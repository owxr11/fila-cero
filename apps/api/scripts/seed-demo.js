import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Timestamp } from 'firebase-admin/firestore'
import { COLLECTIONS, db } from '../src/config/firebase.js'
import { ROLES } from '../src/config/permissions.js'
import * as userRepository from '../src/modules/users/user.repository.js'
import { buildDayKey, formatTicketCode } from '../src/modules/tickets/tickets.utils.js'
import { hashPassword } from '../src/shared/security/password.js'

const ORG_ID = 'demo'
const args = process.argv.slice(2)
const ONLY_RESET = args.includes('--solo-reset')
const RESET_TODAY = ONLY_RESET || args.includes('--reset-today')
const DAYS = Number(args.find((arg) => arg.startsWith('--dias='))?.split('=')[1] ?? 5)

const SECOND_OPERATOR = {
    name: 'Operadora Dos',
    email: 'operador2@filacero.test',
    password: 'Operador12345'
}

const ATTENTION_MINUTES_BY_PREFIX = { A: 4, B: 9, C: 3 }
const HOUR_WEIGHTS = [[9, 1], [10, 3], [11, 4], [12, 3], [13, 2], [14, 2], [15, 2], [16, 1]]

const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const today = buildDayKey()

function runScript(name) {
    const result = spawnSync(process.execPath, [path.join(currentDirectory, name)], { stdio: 'inherit' })

    if (result.status !== 0) {
        throw new Error(`${name} terminó con error`)
    }
}

function seededRandom(seedText) {
    let seed = [...seedText].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 2654435761) >>> 0, 2166136261)

    return function next() {
        seed = (seed + 0x6D2B79F5) >>> 0
        let value = seed
        value = Math.imul(value ^ (value >>> 15), value | 1)
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296
    }
}

function pickHour(random) {
    const total = HOUR_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0)
    let target = random() * total

    for (const [hour, weight] of HOUR_WEIGHTS) {
        target -= weight
        if (target <= 0) {
            return hour
        }
    }

    return HOUR_WEIGHTS.at(-1)[0]
}

function mexicoTime(dayKey, hour, minute) {
    return new Date(`${dayKey}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-06:00`)
}

function addMinutes(date, minutes) {
    return new Date(date.getTime() + minutes * 60000)
}

function previousDayKeys(count) {
    return Array.from({ length: count }, (_, index) => buildDayKey(new Date(Date.now() - (index + 1) * 86400000)))
}

async function commitInBatches(operations) {
    for (let index = 0; index < operations.length; index += 400) {
        const batch = db.batch()
        operations.slice(index, index + 400).forEach((operation) => operation(batch))
        await batch.commit()
    }
}

async function deleteDocs(references) {
    await commitInBatches(references.map((reference) => (batch) => batch.delete(reference)))
    return references.length
}

async function eventsOfTickets(ticketIds) {
    const references = []

    for (let index = 0; index < ticketIds.length; index += 30) {
        const snapshot = await db.collection(COLLECTIONS.serviceEvents)
            .where('ticketId', 'in', ticketIds.slice(index, index + 30))
            .get()
        references.push(...snapshot.docs.map((doc) => doc.ref))
    }

    return references
}

async function resetToday() {
    const tickets = await db.collection(COLLECTIONS.tickets).where('dayKey', '==', today).get()
    const events = await eventsOfTickets(tickets.docs.map((doc) => doc.id))
    const stats = await db.collection(COLLECTIONS.dailyStats).where('dayKey', '==', today).get()

    await deleteDocs([...events, ...tickets.docs.map((doc) => doc.ref), ...stats.docs.map((doc) => doc.ref)])
    console.log(`Día ${today} reiniciado: ${tickets.size} tickets, ${events.length} eventos y ${stats.size} contadores borrados`)
}

async function ensureSecondOperator() {
    const existing = await userRepository.findByEmail(SECOND_OPERATOR.email)
    const passwordHash = await hashPassword(SECOND_OPERATOR.password)

    if (existing) {
        await userRepository.updateUser(existing.id, { name: SECOND_OPERATOR.name, role: ROLES.OPERATOR, passwordHash, active: true })
        console.log(`Actualizado: ${SECOND_OPERATOR.email} (OPERATOR)`)
        return
    }

    await userRepository.createUser({
        name: SECOND_OPERATOR.name,
        email: SECOND_OPERATOR.email,
        passwordHash,
        role: ROLES.OPERATOR,
        active: true
    })
    console.log(`Creado:      ${SECOND_OPERATOR.email} (OPERATOR)`)
}

async function loadCatalog() {
    const [services, counters, operators] = await Promise.all([
        db.collection(COLLECTIONS.services).where('orgId', '==', ORG_ID).where('active', '==', true).get(),
        db.collection(COLLECTIONS.counters).where('orgId', '==', ORG_ID).where('active', '==', true).get(),
        db.collection(COLLECTIONS.users).where('role', '==', ROLES.OPERATOR).where('active', '==', true).get()
    ])

    return {
        services: services.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
        counters: counters.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
        operatorIds: operators.docs.map((doc) => doc.id).sort()
    }
}

function buildDay(dayKey, service, counters, operatorIds) {
    const random = seededRandom(`${dayKey}-${service.prefix}`)
    const total = 10 + Math.floor(random() * 9)
    const baseAttention = ATTENTION_MINUTES_BY_PREFIX[service.prefix] ?? 5

    const arrivals = Array.from({ length: total }, () => mexicoTime(dayKey, pickHour(random), Math.floor(random() * 60)))
        .sort((a, b) => a - b)

    const operations = []
    const ticketsRef = db.collection(COLLECTIONS.tickets)
    const eventsRef = db.collection(COLLECTIONS.serviceEvents)

    arrivals.forEach((createdAt, index) => {
        const number = index + 1
        const counterIndex = Math.floor(random() * counters.length)
        const counter = counters[counterIndex]
        const operatorId = operatorIds.length > 0 ? operatorIds[counterIndex % operatorIds.length] : null
        const outcome = random()
        const reference = ticketsRef.doc()
        const events = [{ type: 'CREATED', at: createdAt, counterId: null, operatorId: null, from: null, to: 'WAITING' }]

        const ticket = {
            orgId: ORG_ID,
            serviceId: service.id,
            serviceName: service.name,
            clientId: `demo-${dayKey}-${service.prefix}-${number}`,
            number,
            code: formatTicketCode(service.prefix, number),
            dayKey,
            status: 'DONE',
            counterId: counter.id,
            operatorId,
            createdAt,
            calledAt: null,
            startedAt: null,
            finishedAt: null,
            cancelledAt: null,
            demo: true
        }

        if (outcome < 0.05) {
            ticket.status = 'CANCELLED'
            ticket.counterId = null
            ticket.operatorId = null
            ticket.cancelledBy = 'VISITOR'
            ticket.cancelledAt = addMinutes(createdAt, 5 + Math.floor(random() * 10))
            events.push({ type: 'CANCELLED', at: ticket.cancelledAt, counterId: null, operatorId: null, from: 'WAITING', to: 'CANCELLED', reason: 'VISITOR_CANCELLED' })
        } else {
            ticket.calledAt = addMinutes(createdAt, 3 + random() * 15)
            events.push({ type: 'CALLED', at: ticket.calledAt, counterId: counter.id, operatorId, from: 'WAITING', to: 'CALLED' })

            if (outcome < 0.13) {
                ticket.status = 'CANCELLED'
                ticket.cancelledAt = addMinutes(ticket.calledAt, 3)
                events.push({ type: 'CANCELLED', at: ticket.cancelledAt, counterId: counter.id, operatorId, from: 'CALLED', to: 'CANCELLED', reason: 'NO_SHOW' })
            } else {
                ticket.startedAt = addMinutes(ticket.calledAt, 0.5 + random())
                ticket.finishedAt = addMinutes(ticket.startedAt, baseAttention * (0.6 + random() * 0.8))
                events.push({ type: 'STARTED', at: ticket.startedAt, counterId: counter.id, operatorId, from: 'CALLED', to: 'IN_SERVICE' })
                events.push({ type: 'FINISHED', at: ticket.finishedAt, counterId: counter.id, operatorId, from: 'IN_SERVICE', to: 'DONE' })
            }
        }

        const stored = Object.fromEntries(Object.entries(ticket).map(([key, value]) => [key, value instanceof Date ? Timestamp.fromDate(value) : value]))
        operations.push((batch) => batch.set(reference, stored))

        for (const event of events) {
            const { at, ...rest } = event
            operations.push((batch) => batch.set(eventsRef.doc(), {
                ticketId: reference.id,
                serviceId: service.id,
                actorId: rest.operatorId,
                ...rest,
                createdAt: Timestamp.fromDate(at),
                demo: true
            }))
        }
    })

    operations.push((batch) => batch.set(db.collection(COLLECTIONS.dailyStats).doc(`${service.id}_${dayKey}`), {
        serviceId: service.id,
        dayKey,
        lastNumber: total,
        issued: total,
        demo: true
    }))

    return { operations, total }
}

async function seedHistory() {
    const previous = await Promise.all([COLLECTIONS.tickets, COLLECTIONS.serviceEvents, COLLECTIONS.dailyStats].map(
        (collection) => db.collection(collection).where('demo', '==', true).get()
    ))
    await deleteDocs(previous.flatMap((snapshot) => snapshot.docs.map((doc) => doc.ref)))

    const { services, counters, operatorIds } = await loadCatalog()
    const operations = []
    let created = 0

    for (const dayKey of previousDayKeys(DAYS)) {
        for (const service of services) {
            const serving = counters.filter((counter) => (counter.serviceIds ?? []).includes(service.id))

            if (serving.length === 0) {
                continue
            }

            const day = buildDay(dayKey, service, serving, operatorIds)
            operations.push(...day.operations)
            created += day.total
        }
    }

    await commitInBatches(operations)
    console.log(`Historial de los últimos ${DAYS} días: ${created} tickets de demostración creados`)
}

async function main() {
    if (!ONLY_RESET) {
        console.log('1. Catálogo')
        runScript('seed-catalog.js')
        console.log('\n2. Cuentas de prueba')
        runScript('seed-users.js')
        await ensureSecondOperator()
        console.log('\n3. Historial de días anteriores')
        await seedHistory()
    }

    if (RESET_TODAY) {
        console.log(`\n${ONLY_RESET ? '' : '4. '}Reinicio del día`)
        await resetToday()
    }

    console.log('\nBase lista para la presentación ✅')
}

try {
    await main()
    process.exit(0)
} catch (error) {
    console.error('\nNo se pudo preparar la base de demostración ❌')
    console.error(error.message)
    process.exit(1)
}
