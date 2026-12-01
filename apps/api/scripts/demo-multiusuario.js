import { COLLECTIONS, db } from '../src/config/firebase.js'
import { ACCOUNTS, ensureApiIsUp, expectStatus, login, loginOperators, request, sleep } from './lib/api-client.js'
import { areConsecutive, checkEvents, findDuplicates } from './lib/checks.js'

const PREFIX = (process.argv.find((arg) => /^--servicio=/.test(arg))?.split('=')[1] ?? 'B').toUpperCase()
const VISITORS = 3
const DELAY_MS = Number(process.env.DEMO_DELAY_MS ?? 1500)
const runId = Date.now().toString(36)

function log(actor, message) {
    const time = new Date().toLocaleTimeString('es-MX', { timeZone: 'America/Mexico_City' })
    console.log(`[${time}] ${actor.padEnd(14)} ${message}`)
}

async function findDemoSetup(adminToken) {
    const services = expectStatus(await request('GET', '/services'), 200, 'Listar servicios')
    const service = services.find((item) => item.prefix === PREFIX && item.active)

    if (!service) {
        throw new Error(`No hay un servicio activo con prefijo ${PREFIX}. Corre npm run seed:demo`)
    }

    const counters = expectStatus(await request('GET', '/counters', { token: adminToken }), 200, 'Listar módulos')
    const servingCounters = counters
        .filter((counter) => counter.active && counter.serviceIds.includes(service.id))
        .slice(0, 2)

    if (servingCounters.length < 2) {
        throw new Error(`Se necesitan 2 módulos activos que atiendan ${service.name}. Corre npm run seed:demo`)
    }

    return { service, counters: servingCounters, services }
}

async function ensureCleanStart(adminToken, counters, services) {
    for (const counter of counters) {
        const current = expectStatus(await request('GET', `/attention/counter/${counter.id}`, { token: adminToken }), 200, `Revisar ${counter.name}`)
        if (current) {
            throw new Error(`${counter.name} está atendiendo el turno ${current.code}. Termínalo o corre npm run seed:demo -- --reset-today`)
        }
    }

    const servedIds = [...new Set(counters.flatMap((counter) => counter.serviceIds))]

    for (const serviceId of servedIds) {
        const queue = expectStatus(await request('GET', `/queue?serviceId=${serviceId}`), 200, 'Revisar la fila')
        if (queue.waiting.length > 0) {
            const name = services.find((service) => service.id === serviceId)?.name ?? serviceId
            throw new Error(`${name} ya tiene ${queue.waiting.length} turnos en espera. Corre npm run seed:demo -- --reset-today para empezar desde cero`)
        }
    }
}

async function visitor(index, service) {
    const actor = `Visitante ${index}`
    const ticket = expectStatus(
        await request('POST', '/tickets', { body: { serviceId: service.id, clientId: `demo-${runId}-visitante-${index}` } }),
        201,
        `${actor} saca turno`
    )
    log(actor, `sacó el turno ${ticket.code} en ${service.name}`)
    return ticket
}

async function operator(name, session, counter, demoTicketIds) {
    const served = []

    while (true) {
        const called = await request('POST', '/attention/call-next', { token: session.token, body: { counterId: counter.id } })

        if (called.status === 404 && called.body?.error?.code === 'NO_WAITING_TICKETS') {
            log(name, `${counter.name}: ya no hay nadie en espera`)
            return served
        }

        const ticket = expectStatus(called, 200, `${name} llama al siguiente`)

        if (!demoTicketIds.has(ticket.id)) {
            throw new Error(`${name} llamó a ${ticket.code}, que no es de esta demostración`)
        }

        log(name, `${counter.name}: llama a ${ticket.code}`)
        await sleep(DELAY_MS)

        const body = { counterId: counter.id }
        expectStatus(await request('POST', `/attention/${ticket.id}/start`, { token: session.token, body }), 200, `${name} inicia ${ticket.code}`)
        log(name, `${counter.name}: atiende a ${ticket.code}`)
        await sleep(DELAY_MS)

        expectStatus(await request('POST', `/attention/${ticket.id}/finish`, { token: session.token, body }), 200, `${name} termina ${ticket.code}`)
        log(name, `${counter.name}: terminó ${ticket.code}`)
        served.push(ticket.code)
    }
}

async function findEvents(ticketIds) {
    const snapshot = await db.collection(COLLECTIONS.serviceEvents).where('ticketId', 'in', ticketIds).get()
    return snapshot.docs.map((doc) => doc.data())
}

async function main() {
    await ensureApiIsUp()

    const admin = await login(ACCOUNTS.admin)
    if (!admin) {
        throw new Error(`No se pudo iniciar sesión con ${ACCOUNTS.admin.email}. Corre npm run seed:demo`)
    }

    const [operator1, operator2] = await loginOperators()
    const { service, counters, services } = await findDemoSetup(admin.token)
    await ensureCleanStart(admin.token, counters, services)

    console.log(`\nDemostración multiusuario: ${VISITORS} visitantes y 2 operadores en ${service.prefix} · ${service.name}\n`)

    const tickets = await Promise.all(Array.from({ length: VISITORS }, (_, index) => visitor(index + 1, service)))
    const demoTicketIds = new Set(tickets.map((ticket) => ticket.id))

    for (const ticket of tickets) {
        const status = expectStatus(await request('GET', `/queue/tickets/${ticket.id}`), 200, 'Consultar turno')
        log('Visitante', `${ticket.code}: ${status.ahead} personas delante, ≈ ${status.estimatedMinutes} min`)
    }

    await sleep(DELAY_MS)

    const served = await Promise.all([
        operator(`${operator1.user.name}`.slice(0, 14), operator1, counters[0], demoTicketIds),
        operator(`${operator2.user.name}`.slice(0, 14), operator2, counters[1], demoTicketIds)
    ])

    const numbers = tickets.map((ticket) => ticket.number)
    const finalStatuses = await Promise.all(tickets.map(async (ticket) => {
        const status = expectStatus(await request('GET', `/queue/tickets/${ticket.id}`), 200, 'Consultar turno final')
        return { code: ticket.code, status: status.status }
    }))
    const notDone = finalStatuses.filter((item) => item.status !== 'DONE')
    const events = await findEvents([...demoTicketIds])
    const eventProblems = checkEvents([...demoTicketIds], events, ['CREATED', 'CALLED', 'STARTED', 'FINISHED'])

    const checks = [
        {
            title: 'Números consecutivos y sin repetir',
            ok: findDuplicates(numbers).length === 0 && areConsecutive(numbers),
            detail: tickets.map((ticket) => ticket.code).sort().join(', ')
        },
        {
            title: 'Cada ticket terminó como DONE',
            ok: notDone.length === 0,
            detail: finalStatuses.map((item) => `${item.code} ${item.status}`).join(', ')
        },
        {
            title: 'Eventos registrados (CREATED, CALLED, STARTED, FINISHED)',
            ok: eventProblems.length === 0,
            detail: eventProblems.length === 0
                ? `${events.length} eventos para ${tickets.length} tickets`
                : eventProblems.map((problem) => `${problem.ticketId} tiene ${problem.count} ${problem.type}`).join('; ')
        }
    ]

    console.log('\nResumen')
    console.log(`  ${counters[0].name}: ${served[0].join(', ') || 'ninguno'}`)
    console.log(`  ${counters[1].name}: ${served[1].join(', ') || 'ninguno'}`)
    console.log('\nVerificación')
    for (const check of checks) {
        console.log(`  ${check.ok ? 'OK   ' : 'FALLÓ'} ${check.title}: ${check.detail}`)
    }

    const ok = checks.every((check) => check.ok)
    console.log(`\nResultado: ${ok ? 'TODO OK' : 'FALLÓ'}`)
    return ok
}

try {
    const ok = await main()
    process.exit(ok ? 0 : 1)
} catch (error) {
    console.error(`\nNo se pudo completar la demostración: ${error.message}`)
    process.exit(1)
}
