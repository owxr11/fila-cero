import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { COLLECTIONS, db } from '../src/config/firebase.js'
import { buildDayKey } from '../src/modules/tickets/tickets.utils.js'
import { ACCOUNTS, API_URL, ensureApiIsUp, expectStatus, login, loginOperators, request } from './lib/api-client.js'
import { areConsecutive, checkEvents, countBy, findDuplicates, ticketsCalledTwice } from './lib/checks.js'

const TOTAL = Number(process.env.TOTAL ?? 30)
const DUPLICATE_ATTEMPTS = 5
const KEEP_DATA = process.argv.includes('--keep')
const SERVICE = { name: 'Prueba de concurrencia', prefix: 'X' }
const COUNTER_NAMES = ['Concurrencia 1', 'Concurrencia 2']

const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const REPORT_PATH = path.resolve(currentDirectory, '../../../evidencias/concurrencia.md')

const runId = Date.now().toString(36)
const dayKey = buildDayKey()
const steps = []

function record(title, ok, lines) {
    steps.push({ title, ok, lines })
    console.log(`\n${ok ? 'OK   ' : 'FALLÓ'} ${title}`)
    for (const line of lines) {
        console.log(`      ${line}`)
    }
}

async function findOrCreateService(token) {
    const services = expectStatus(await request('GET', '/services'), 200, 'Listar servicios')
    const existing = services.find((service) => service.prefix === SERVICE.prefix)

    if (existing) {
        return expectStatus(
            await request('PATCH', `/services/${existing.id}`, { token, body: { name: SERVICE.name, active: true } }),
            200,
            'Activar el servicio de prueba'
        )
    }

    return expectStatus(
        await request('POST', '/services', { token, body: { ...SERVICE, active: true } }),
        201,
        'Crear el servicio de prueba'
    )
}

async function findOrCreateCounters(token, serviceId) {
    const counters = expectStatus(await request('GET', '/counters', { token }), 200, 'Listar módulos')

    return Promise.all(COUNTER_NAMES.map(async (name) => {
        const existing = counters.find((counter) => counter.name === name)
        const body = { name, serviceIds: [serviceId], active: true }

        if (existing) {
            return expectStatus(await request('PATCH', `/counters/${existing.id}`, { token, body }), 200, `Activar ${name}`)
        }

        return expectStatus(await request('POST', '/counters', { token, body }), 201, `Crear ${name}`)
    }))
}

async function setActive(token, service, counters, active) {
    await request('PATCH', `/services/${service.id}`, { token, body: { active } })
    await Promise.all(counters.map((counter) => request('PATCH', `/counters/${counter.id}`, { token, body: { active } })))
}

async function deleteInBatches(references) {
    for (let index = 0; index < references.length; index += 400) {
        const batch = db.batch()
        references.slice(index, index + 400).forEach((reference) => batch.delete(reference))
        await batch.commit()
    }
}

async function findEvents(ticketIds) {
    const events = []

    for (let index = 0; index < ticketIds.length; index += 30) {
        const snapshot = await db.collection(COLLECTIONS.serviceEvents)
            .where('ticketId', 'in', ticketIds.slice(index, index + 30))
            .get()
        events.push(...snapshot.docs.map((doc) => ({ id: doc.id, ref: doc.ref, ...doc.data() })))
    }

    return events
}

async function cleanServiceDay(serviceId) {
    const tickets = await db.collection(COLLECTIONS.tickets)
        .where('serviceId', '==', serviceId)
        .where('dayKey', '==', dayKey)
        .get()
    const events = await findEvents(tickets.docs.map((doc) => doc.id))

    await deleteInBatches([
        ...events.map((event) => event.ref),
        ...tickets.docs.map((doc) => doc.ref),
        db.collection(COLLECTIONS.dailyStats).doc(`${serviceId}_${dayKey}`)
    ])

    return tickets.size
}

async function issueTicket(serviceId, clientId) {
    return request('POST', '/tickets', { body: { serviceId, clientId } })
}

async function operatorLoop(operator, counter) {
    const calls = []
    const errors = []

    while (true) {
        const called = await request('POST', '/attention/call-next', {
            token: operator.token,
            body: { counterId: counter.id }
        })

        if (called.status === 404 && called.body?.error?.code === 'NO_WAITING_TICKETS') {
            break
        }

        if (called.status !== 200) {
            errors.push(`${counter.name}: call-next respondió ${called.status} ${called.body?.error?.code ?? ''}`)
            break
        }

        const ticket = called.body.data
        calls.push({ ticketId: ticket.id, code: ticket.code, counterId: counter.id })

        const body = { counterId: counter.id }
        const started = await request('POST', `/attention/${ticket.id}/start`, { token: operator.token, body })
        const finished = await request('POST', `/attention/${ticket.id}/finish`, { token: operator.token, body })

        if (started.status !== 200 || finished.status !== 200) {
            errors.push(`${counter.name}: ${ticket.code} no se pudo iniciar o terminar (${started.status}/${finished.status})`)
            break
        }
    }

    return { calls, errors }
}

async function freeCounter(token, counter) {
    const current = await request('GET', `/attention/counter/${counter.id}`, { token })
    const ticket = current.body?.data

    if (!ticket) {
        return
    }

    const action = ticket.status === 'IN_SERVICE' ? 'finish' : 'cancel'
    await request('POST', `/attention/${ticket.id}/${action}`, { token, body: { counterId: counter.id } })
}

async function writeReport({ service, counters, startedAt, durationMs, kept }) {
    const ok = steps.every((step) => step.ok)
    const lines = [
        '# Prueba de concurrencia',
        '',
        `- **Fecha:** ${startedAt.toLocaleString('es-MX', { timeZone: 'America/Mexico_City' })} (hora de México)`,
        `- **API:** ${API_URL}`,
        `- **Servicio aislado:** ${service.prefix} · ${service.name}`,
        `- **Módulos:** ${counters.map((counter) => counter.name).join(' y ')} (ambos atienden solo el servicio ${service.prefix})`,
        `- **Duración:** ${(durationMs / 1000).toFixed(1)} s`,
        `- **Resultado:** ${ok ? '✅ TODO OK' : '❌ FALLÓ'}`,
        '',
        '## Qué se probó',
        '',
        `1. ${TOTAL} visitantes distintos sacan turno al mismo tiempo: ningún número se repite y quedan consecutivos.`,
        `2. Un mismo visitante (mismo \`clientId\`) pide ${DUPLICATE_ATTEMPTS} turnos al mismo tiempo: solo se crea uno.`,
        '3. Dos operadores, cada uno en su módulo, llaman, inician y terminan turnos al mismo tiempo hasta vaciar la fila: ningún ticket se entrega a dos módulos.',
        '4. Queda un solo ticket y los dos operadores lo llaman en el mismo instante: solo uno se lo lleva.',
        '',
        '## Resultados',
        ''
    ]

    for (const step of steps) {
        lines.push(`### ${step.ok ? '✅' : '❌'} ${step.title}`, '')
        for (const line of step.lines) {
            lines.push(`- ${line}`)
        }
        lines.push('')
    }

    lines.push(
        '## Cómo se garantiza',
        '',
        '- **Número único:** el número se reparte dentro de una transacción de Firestore sobre `dailyStats/{serviceId}_{dayKey}`. Si dos solicitudes leen el mismo `lastNumber`, Firestore reintenta una de ellas con el valor nuevo.',
        '- **Un ticket por módulo:** `call-next` lee el primer ticket en espera y lo marca como `CALLED` dentro de una transacción. Si otro operador lo tomó primero, la transacción se reintenta y ya no lo ve en espera.',
        '- **Sin duplicados por visitante:** la misma transacción que reparte el número revisa si ese `clientId` ya tiene un turno activo en el servicio.',
        '',
        '## Cómo repetirla',
        '',
        '```bash',
        'npm run test:concurrency',
        '```',
        '',
        kept
            ? 'Los tickets de la prueba se conservaron (`--keep`).'
            : 'Al terminar, el script borra los tickets de prueba del día y desactiva el servicio y los módulos de prueba, para no alterar el historial ni los indicadores.'
    )

    await mkdir(path.dirname(REPORT_PATH), { recursive: true })
    await writeFile(REPORT_PATH, `${lines.join('\n')}\n`, 'utf8')
    return REPORT_PATH
}

async function main() {
    const startedAt = new Date()
    await ensureApiIsUp()

    const admin = await login(ACCOUNTS.admin)
    if (!admin) {
        throw new Error(`No se pudo iniciar sesión con ${ACCOUNTS.admin.email}. Corre npm run seed:demo`)
    }

    const operators = await loginOperators()

    console.log('Preparando servicio y módulos aislados...')
    const service = await findOrCreateService(admin.token)
    const counters = await findOrCreateCounters(admin.token, service.id)
    await Promise.all(counters.map((counter) => freeCounter(admin.token, counter)))
    const leftovers = await cleanServiceDay(service.id)
    console.log(`Servicio ${service.prefix} listo (${leftovers} tickets de corridas anteriores borrados)`)

    const issued = await Promise.all(
        Array.from({ length: TOTAL }, (_, index) => issueTicket(service.id, `concurrencia-${runId}-${index}`))
    )
    const created = issued.filter((result) => result.status === 201).map((result) => result.body.data)
    const numbers = created.map((ticket) => ticket.number)
    const repeatedNumbers = findDuplicates(numbers)
    record(`${TOTAL} turnos emitidos al mismo tiempo`, created.length === TOTAL && repeatedNumbers.length === 0 && areConsecutive(numbers), [
        `Creados: ${created.length}/${TOTAL}`,
        `Números repetidos: ${repeatedNumbers.length === 0 ? 'ninguno' : repeatedNumbers.join(', ')}`,
        `Rango: ${Math.min(...numbers)} a ${Math.max(...numbers)} (${areConsecutive(numbers) ? 'consecutivos' : 'con huecos'})`
    ])

    const sameClient = `duplicado-${runId}`
    const duplicates = await Promise.all(
        Array.from({ length: DUPLICATE_ATTEMPTS }, () => issueTicket(service.id, sameClient))
    )
    const duplicateCreated = duplicates.filter((result) => result.status === 201)
    const duplicateRejected = duplicates.filter((result) => result.status === 409 && result.body?.error?.code === 'ACTIVE_TICKET_EXISTS')
    record(`El mismo visitante pide ${DUPLICATE_ATTEMPTS} turnos al mismo tiempo`, duplicateCreated.length === 1 && duplicateRejected.length === DUPLICATE_ATTEMPTS - 1, [
        `Creados: ${duplicateCreated.length} (se esperaba 1)`,
        `Rechazados con 409 ACTIVE_TICKET_EXISTS: ${duplicateRejected.length} (se esperaban ${DUPLICATE_ATTEMPTS - 1})`
    ])

    const waitingIds = [...created, ...duplicateCreated.map((result) => result.body.data)].map((ticket) => ticket.id)
    const loops = await Promise.all(counters.map((counter, index) => operatorLoop(operators[index], counter)))
    const calls = loops.flatMap((loop) => loop.calls)
    const loopErrors = loops.flatMap((loop) => loop.errors)
    const calledTwice = ticketsCalledTwice(calls)
    const perCounter = countBy(calls, (call) => counters.find((counter) => counter.id === call.counterId).name)

    const events = await findEvents(waitingIds)
    const eventProblems = checkEvents(waitingIds, events, ['CREATED', 'CALLED', 'STARTED', 'FINISHED'])
    const ticketSnapshots = await db.getAll(...waitingIds.map((id) => db.collection(COLLECTIONS.tickets).doc(id)))
    const notDone = ticketSnapshots.filter((snapshot) => snapshot.get('status') !== 'DONE')

    record('Dos operadores atienden la fila al mismo tiempo', calledTwice.length === 0 && calls.length === waitingIds.length && loopErrors.length === 0 && eventProblems.length === 0 && notDone.length === 0, [
        `Tickets en la fila: ${waitingIds.length}; llamados: ${calls.length}`,
        ...Object.entries(perCounter).map(([name, count]) => `${name}: ${count} tickets`),
        `Tickets entregados a dos módulos: ${calledTwice.length === 0 ? 'ninguno' : calledTwice.map((item) => item.ticketId).join(', ')}`,
        `Tickets que no terminaron en DONE: ${notDone.length}`,
        `Eventos con problemas (cada ticket debe tener 1 CREATED, 1 CALLED, 1 STARTED y 1 FINISHED): ${eventProblems.length}`,
        ...loopErrors
    ])

    const last = expectStatus(await issueTicket(service.id, `ultimo-${runId}`), 201, 'Emitir el último ticket')
    const race = await Promise.all(counters.map((counter, index) => request('POST', '/attention/call-next', {
        token: operators[index].token,
        body: { counterId: counter.id }
    })))
    const winners = race.filter((result) => result.status === 200)
    const losers = race.filter((result) => result.status === 404 && result.body?.error?.code === 'NO_WAITING_TICKETS')
    const winnerCounter = counters[race.findIndex((result) => result.status === 200)]

    if (winners.length === 1) {
        const body = { counterId: winnerCounter.id }
        const token = operators[counters.indexOf(winnerCounter)].token
        await request('POST', `/attention/${last.id}/start`, { token, body })
        await request('POST', `/attention/${last.id}/finish`, { token, body })
    }

    record('Los dos operadores se pelean el último ticket', winners.length === 1 && losers.length === 1 && winners[0].body.data.id === last.id, [
        `Ticket en juego: ${last.code}`,
        `Se lo llevó: ${winnerCounter?.name ?? 'nadie'}`,
        `El otro módulo recibió 404 NO_WAITING_TICKETS: ${losers.length === 1 ? 'sí' : 'no'}`
    ])

    if (!KEEP_DATA) {
        await cleanServiceDay(service.id)
    }
    await setActive(admin.token, service, counters, false)

    const reportPath = await writeReport({
        service,
        counters,
        startedAt,
        durationMs: Date.now() - startedAt.getTime(),
        kept: KEEP_DATA
    })

    const ok = steps.every((step) => step.ok)
    console.log(`\nResultado: ${ok ? 'TODO OK' : 'FALLÓ'}`)
    console.log(`Reporte guardado en ${reportPath}`)
    return ok
}

try {
    const ok = await main()
    process.exit(ok ? 0 : 1)
} catch (error) {
    console.error(`\nNo se pudo completar la prueba: ${error.message}`)
    process.exit(1)
}
