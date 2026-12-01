import { FieldValue } from 'firebase-admin/firestore'
import { COLLECTIONS, db } from '../../config/firebase.js'
import { ACTIVE_STATUSES } from './attention.utils.js'

const tickets = () => db.collection(COLLECTIONS.tickets)
const counters = () => db.collection(COLLECTIONS.counters)

function toDate(value) {
    return value && typeof value.toDate === 'function' ? value.toDate().toISOString() : value ?? null
}

function toTicket(snapshot) {
    const data = snapshot.data()

    return {
        id: snapshot.id,
        serviceId: data.serviceId,
        serviceName: data.serviceName ?? null,
        number: data.number,
        code: data.code,
        dayKey: data.dayKey,
        status: data.status,
        counterId: data.counterId ?? null,
        operatorId: data.operatorId ?? null,
        recallCount: data.recallCount ?? 0,
        createdAt: toDate(data.createdAt),
        calledAt: toDate(data.calledAt),
        recalledAt: toDate(data.recalledAt),
        startedAt: toDate(data.startedAt),
        finishedAt: toDate(data.finishedAt),
        cancelledAt: toDate(data.cancelledAt)
    }
}

function toCounter(snapshot) {
    const data = snapshot.data()

    return {
        id: snapshot.id,
        name: data.name,
        serviceIds: data.serviceIds ?? [],
        active: data.active,
        // Si el módulo no tiene el campo, se considera abierto
        open: data.open ?? true
    }
}

// Los eventos viejos guardan la hora en createdAt y los de emisión en at
function toEvent(snapshot) {
    const data = snapshot.data()

    return {
        id: snapshot.id,
        type: data.type,
        from: data.from ?? null,
        to: data.to ?? null,
        reason: data.reason ?? null,
        counterId: data.counterId ?? null,
        operatorId: data.operatorId ?? data.actorId ?? null,
        at: toDate(data.at ?? data.createdAt)
    }
}

// Todas las lecturas y escrituras reciben `tx` al final.
// En las lecturas es opcional: sin transacción se lee directo.
function read(target, tx) {
    return tx ? tx.get(target) : target.get()
}

// Ejecuta la operación completa dentro de una transacción de Firestore
export function runInTransaction(operation) {
    return db.runTransaction(operation)
}

export async function findTicketById(id, tx) {
    const snapshot = await read(tickets().doc(id), tx)
    return snapshot.exists ? toTicket(snapshot) : null
}

export async function findCounterById(id, tx) {
    const snapshot = await read(counters().doc(id), tx)
    return snapshot.exists ? toCounter(snapshot) : null
}

// Ticket que el módulo tiene llamado o en atención hoy (null si está libre)
export async function findActiveByCounter(counterId, dayKey, tx) {
    const query = tickets()
        .where('counterId', '==', counterId)
        .where('dayKey', '==', dayKey)
        .where('status', 'in', [...ACTIVE_STATUSES])
        .limit(1)

    const snapshot = await read(query, tx)
    return snapshot.empty ? null : toTicket(snapshot.docs[0])
}

// Primer ticket en espera de cada servicio.
// Usa el índice compuesto serviceId + dayKey + status + number (firebase/firestore.indexes.json)
export async function findFirstWaitingByService(serviceIds, dayKey, tx) {
    const snapshots = await Promise.all(serviceIds.map((serviceId) => {
        const query = tickets()
            .where('serviceId', '==', serviceId)
            .where('dayKey', '==', dayKey)
            .where('status', '==', 'WAITING')
            .orderBy('number', 'asc')
            .limit(1)

        return read(query, tx)
    }))

    return snapshots
        .filter((snapshot) => !snapshot.empty)
        .map((snapshot) => toTicket(snapshot.docs[0]))
}

// Tickets terminados hoy por un operador (solo igualdades: no necesita índice nuevo)
export async function findDoneByOperator(operatorId, dayKey) {
    const snapshot = await tickets()
        .where('operatorId', '==', operatorId)
        .where('dayKey', '==', dayKey)
        .where('status', '==', 'DONE')
        .get()

    return snapshot.docs.map(toTicket)
}

// Todos los eventos de un ticket (se ordenan en memoria con buildTimeline)
export async function findEventsByTicket(ticketId) {
    const snapshot = await db.collection(COLLECTIONS.serviceEvents)
        .where('ticketId', '==', ticketId)
        .get()

    return snapshot.docs.map(toEvent)
}

export function updateTicket(id, changes, tx) {
    tx.update(tickets().doc(id), changes)
}

export function updateCounter(id, changes, tx) {
    tx.update(counters().doc(id), {
        ...changes,
        updatedAt: FieldValue.serverTimestamp()
    })
}

// Repetir el llamado no cambia el estado ni calledAt: solo anota cuándo y cuántas veces
export function markRecalled(id, tx) {
    tx.update(tickets().doc(id), {
        recalledAt: new Date(),
        recallCount: FieldValue.increment(1)
    })
}

// Se escriben at y createdAt juntos para que la bitácora ordene bien con cualquiera de los dos
export function recordEvent(event, tx) {
    const now = FieldValue.serverTimestamp()

    tx.set(db.collection(COLLECTIONS.serviceEvents).doc(), {
        ...event,
        reason: event.reason ?? null,
        actorId: event.operatorId ?? null,
        at: now,
        createdAt: now
    })
}
