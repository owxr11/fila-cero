import { AppError } from '../../shared/errors/app-errors.js'
import { buildDayKey } from '../tickets/tickets.utils.js'
import * as userRepository from '../users/user.repository.js'
import * as repository from './attention.repository.js'
import {
    averageAttentionMinutes,
    buildTimeline,
    canTransition,
    minutesBetween,
    pickLowestNumber,
    roundOneDecimal
} from './attention.utils.js'

// Qué estado, evento y hora se guardan en cada operación
const OPERATIONS = Object.freeze({
    start: { to: 'IN_SERVICE', type: 'STARTED', timeField: 'startedAt' },
    finish: { to: 'DONE', type: 'FINISHED', timeField: 'finishedAt' },
    cancel: { to: 'CANCELLED', type: 'CANCELLED', timeField: 'cancelledAt' }
})

function ticketNotFound() {
    return new AppError({
        statusCode: 404,
        code: 'TICKET_NOT_FOUND',
        message: 'Ticket no encontrado'
    })
}

function counterNotFound() {
    return new AppError({
        statusCode: 404,
        code: 'COUNTER_NOT_FOUND',
        message: 'Módulo no encontrado'
    })
}

function invalidTransition(from, to) {
    return new AppError({
        statusCode: 409,
        code: 'INVALID_TRANSITION',
        message: `No se puede cambiar el ticket de ${from} a ${to}`,
        details: { from, to }
    })
}

// Llama al siguiente ticket en espera de los servicios del módulo.
// Todo ocurre en una transacción: si otro operador toma el mismo ticket al mismo tiempo,
// Firestore reintenta una de las dos y la segunda ya no lo ve en espera.
export async function callNext({ counterId }, auth) {
    const dayKey = buildDayKey()

    return repository.runInTransaction(async (tx) => {
        // Lecturas (en Firestore todas van antes de las escrituras)
        const counter = await repository.findCounterById(counterId, tx)

        if (!counter) {
            throw counterNotFound()
        }

        if (!counter.active) {
            throw new AppError({
                statusCode: 409,
                code: 'COUNTER_INACTIVE',
                message: 'El módulo está desactivado'
            })
        }

        if (counter.open === false) {
            throw new AppError({
                statusCode: 409,
                code: 'COUNTER_PAUSED',
                message: 'El módulo está en pausa. Ábrelo para llamar tickets'
            })
        }

        const active = await repository.findActiveByCounter(counterId, dayKey, tx)

        if (active) {
            throw new AppError({
                statusCode: 409,
                code: 'COUNTER_BUSY',
                message: 'El módulo ya tiene un ticket activo',
                details: { ticketId: active.id, code: active.code, status: active.status }
            })
        }

        const waiting = await repository.findFirstWaitingByService(counter.serviceIds, dayKey, tx)
        const ticket = pickLowestNumber(waiting)

        if (!ticket) {
            throw new AppError({
                statusCode: 404,
                code: 'NO_WAITING_TICKETS',
                message: 'No hay tickets en espera para este módulo'
            })
        }

        if (!canTransition(ticket.status, 'CALLED')) {
            throw invalidTransition(ticket.status, 'CALLED')
        }

        // Escrituras
        const calledAt = new Date()

        repository.updateTicket(ticket.id, {
            status: 'CALLED',
            counterId,
            operatorId: auth.userId,
            calledAt
        }, tx)
        repository.recordEvent({
            ticketId: ticket.id,
            serviceId: ticket.serviceId,
            type: 'CALLED',
            from: ticket.status,
            to: 'CALLED',
            counterId,
            operatorId: auth.userId
        }, tx)

        return {
            ...ticket,
            status: 'CALLED',
            counterId,
            operatorId: auth.userId,
            calledAt: calledAt.toISOString()
        }
    })
}

// Inicia, finaliza o cancela un ticket (misma secuencia: leer, validar, guardar, registrar evento)
async function changeStatus(operation, ticketId, { counterId, reason } = {}, auth) {
    const { to, type, timeField } = OPERATIONS[operation]

    return repository.runInTransaction(async (tx) => {
        // Lecturas
        const ticket = await repository.findTicketById(ticketId, tx)

        if (!ticket) {
            throw ticketNotFound()
        }

        if (counterId && !(await repository.findCounterById(counterId, tx))) {
            throw counterNotFound()
        }

        // Validación
        if (!canTransition(ticket.status, to)) {
            throw invalidTransition(ticket.status, to)
        }

        // "No se presentó" solo tiene sentido si ya se había llamado a la persona
        if (reason === 'NO_SHOW' && ticket.status !== 'CALLED') {
            throw new AppError({
                statusCode: 409,
                code: 'NO_SHOW_REQUIRES_CALLED',
                message: 'Solo se puede marcar "No se presentó" en un ticket llamado',
                details: { status: ticket.status }
            })
        }

        // Escrituras
        const at = new Date()

        repository.updateTicket(ticketId, {
            status: to,
            operatorId: auth.userId,
            [timeField]: at,
            ...(operation === 'cancel' ? { cancelledBy: 'OPERATOR' } : {})
        }, tx)
        repository.recordEvent({
            ticketId,
            serviceId: ticket.serviceId,
            type,
            from: ticket.status,
            to,
            reason: reason ?? null,
            counterId: counterId ?? ticket.counterId,
            operatorId: auth.userId
        }, tx)

        return {
            ...ticket,
            status: to,
            operatorId: auth.userId,
            [timeField]: at.toISOString()
        }
    })
}

export function startTicket(ticketId, body, auth) {
    return changeStatus('start', ticketId, body, auth)
}

export function finishTicket(ticketId, body, auth) {
    return changeStatus('finish', ticketId, body, auth)
}

export function cancelTicket(ticketId, body, auth) {
    return changeStatus('cancel', ticketId, body, auth)
}

// Repite el llamado de un ticket que sigue en CALLED y deja el evento RECALLED
export async function recallTicket(ticketId, { counterId } = {}, auth) {
    return repository.runInTransaction(async (tx) => {
        const ticket = await repository.findTicketById(ticketId, tx)

        if (!ticket) {
            throw ticketNotFound()
        }

        if (counterId && !(await repository.findCounterById(counterId, tx))) {
            throw counterNotFound()
        }

        if (ticket.status !== 'CALLED') {
            throw new AppError({
                statusCode: 409,
                code: 'TICKET_NOT_CALLED',
                message: 'Solo se puede volver a llamar un ticket que está en estado CALLED',
                details: { status: ticket.status }
            })
        }

        const recalledAt = new Date()

        repository.markRecalled(ticketId, tx)
        repository.recordEvent({
            ticketId,
            serviceId: ticket.serviceId,
            type: 'RECALLED',
            from: 'CALLED',
            to: 'CALLED',
            counterId: counterId ?? ticket.counterId,
            operatorId: auth.userId
        }, tx)

        return {
            ...ticket,
            recalledAt: recalledAt.toISOString(),
            recallCount: (ticket.recallCount ?? 0) + 1
        }
    })
}

// Abre o pausa un módulo. Un módulo en pausa no puede llamar tickets.
// No se puede pausar mientras tenga un ticket llamado o en atención.
export async function setCounterOpen(counterId, open) {
    const dayKey = buildDayKey()

    return repository.runInTransaction(async (tx) => {
        const counter = await repository.findCounterById(counterId, tx)

        if (!counter) {
            throw counterNotFound()
        }

        if (!open) {
            const active = await repository.findActiveByCounter(counterId, dayKey, tx)

            if (active) {
                throw new AppError({
                    statusCode: 409,
                    code: 'COUNTER_BUSY',
                    message: 'Termina o cancela el ticket activo antes de pausar el módulo',
                    details: { ticketId: active.id, code: active.code, status: active.status }
                })
            }
        }

        repository.updateCounter(counterId, { open }, tx)

        return { ...counter, open }
    })
}

// Ticket que el módulo está atendiendo (llamado o en atención); null si está libre
export async function getCounterTicket(counterId) {
    const counter = await repository.findCounterById(counterId)

    if (!counter) {
        throw counterNotFound()
    }

    return repository.findActiveByCounter(counterId, buildDayKey())
}

// Línea de tiempo del ticket: creado, llamado, vuelto a llamar, iniciado, terminado o cancelado
export async function getTicketEvents(ticketId) {
    const ticket = await repository.findTicketById(ticketId)

    if (!ticket) {
        throw ticketNotFound()
    }

    const events = buildTimeline(await repository.findEventsByTicket(ticketId))

    const counterIds = [...new Set(events.map((event) => event.counterId).filter(Boolean))]
    const operatorIds = [...new Set(events.map((event) => event.operatorId).filter(Boolean))]

    const [foundCounters, foundUsers] = await Promise.all([
        Promise.all(counterIds.map((id) => repository.findCounterById(id))),
        Promise.all(operatorIds.map((id) => userRepository.findById(id)))
    ])

    const counterNames = new Map(foundCounters.filter(Boolean).map((counter) => [counter.id, counter.name]))
    const operatorNames = new Map(foundUsers.filter(Boolean).map((user) => [user.id, user.name]))

    return {
        ticketId: ticket.id,
        code: ticket.code,
        status: ticket.status,
        events: events.map((event) => ({
            ...event,
            counterName: counterNames.get(event.counterId) ?? null,
            operatorName: operatorNames.get(event.operatorId) ?? null
        }))
    }
}

// Atenciones del día del operador autenticado, con su tiempo promedio
export async function getMyAttentions(auth) {
    const dayKey = buildDayKey()
    const done = await repository.findDoneByOperator(auth.userId, dayKey)

    const tickets = done
        .map((ticket) => ({
            id: ticket.id,
            code: ticket.code,
            serviceName: ticket.serviceName,
            counterId: ticket.counterId,
            startedAt: ticket.startedAt,
            finishedAt: ticket.finishedAt,
            attentionMinutes: roundOneDecimal(minutesBetween(ticket.startedAt, ticket.finishedAt))
        }))
        .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))

    return {
        dayKey,
        attended: tickets.length,
        averageAttentionMinutes: averageAttentionMinutes(done),
        tickets
    }
}
