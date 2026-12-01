import { COLLECTIONS, db } from '../../config/firebase.js'

const EVENT_PRIORITY = Object.freeze({
    FINISHED: 4,
    STARTED: 3,
    CANCELLED: 2,
    CALLED: 1
})

const EVENT_BATCH_SIZE = 30

function toIso(value) {
    return value && typeof value.toDate === 'function' ? value.toDate().toISOString() : value ?? null
}

function toStatsTicket(snapshot) {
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
        createdAt: toIso(data.createdAt),
        calledAt: toIso(data.calledAt),
        startedAt: toIso(data.startedAt),
        finishedAt: toIso(data.finishedAt),
        cancelledAt: toIso(data.cancelledAt)
    }
}

export async function findTicketsByDay({ date, serviceId }) {
    let query = db.collection(COLLECTIONS.tickets).where('dayKey', '==', date)

    if (serviceId) {
        query = query.where('serviceId', '==', serviceId)
    }

    const snapshot = await query.get()
    return snapshot.docs.map(toStatsTicket)
}


export async function findOperatorIdsByTicketIds(ticketIds) {
    if (!ticketIds || ticketIds.length === 0) {
        return {}
    }

    const bestByTicket = new Map()

    for (let index = 0; index < ticketIds.length; index += EVENT_BATCH_SIZE) {
        const batch = ticketIds.slice(index, index + EVENT_BATCH_SIZE)
        const snapshot = await db
            .collection(COLLECTIONS.serviceEvents)
            .where('ticketId', 'in', batch)
            .get()

        for (const doc of snapshot.docs) {
            const event = doc.data()
            if (!event.ticketId || !event.operatorId) {
                continue
            }

            const priority = EVENT_PRIORITY[event.type] ?? 0
            const current = bestByTicket.get(event.ticketId)
            if (!current || priority > current.priority) {
                bestByTicket.set(event.ticketId, {
                    operatorId: event.operatorId,
                    priority
                })
            }
        }
    }

    return Object.fromEntries(
        [...bestByTicket.entries()].map(([ticketId, entry]) => [ticketId, entry.operatorId])
    )
}
