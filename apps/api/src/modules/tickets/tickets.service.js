import { cancelTicketByVisitorTransaction, createTicketTransaction } from './tickets.repository.js'
import { AppError } from '../../shared/errors/app-errors.js'

export async function createTicket({ serviceId, clientId }) {
    const result = await createTicketTransaction({ serviceId, clientId })

    if (result.error === 'SERVICE_NOT_FOUND') {
        throw new AppError({
            statusCode: 404,
            code: 'SERVICE_NOT_FOUND',
            message: 'Servicio no encontrado'
        })
    }

    if (result.error === 'SERVICE_INACTIVE') {
        throw new AppError({
            statusCode: 409,
            code: 'SERVICE_INACTIVE',
            message: 'El servicio no está activo actualmente'
        })
    }

    if (result.error === 'ACTIVE_TICKET_EXISTS') {
        throw new AppError({
            statusCode: 409,
            code: 'ACTIVE_TICKET_EXISTS',
            message: `Ya tienes el turno ${result.existing.code}`,
            details: { ticketId: result.existing.id, code: result.existing.code }
        })
    }

    return result.ticket
}

const CANCEL_ERRORS = Object.freeze({
    TICKET_NOT_FOUND: {
        statusCode: 404,
        message: 'Ticket no encontrado'
    },
    TICKET_NOT_OWNED: {
        statusCode: 403,
        message: 'Solo puedes cancelar un turno que sacaste desde este dispositivo'
    },
    TICKET_NOT_CANCELLABLE: {
        statusCode: 409,
        message: 'Solo puedes cancelar tu turno mientras está en espera'
    }
})

export async function cancelTicketByVisitor({ ticketId, clientId }) {
    const result = await cancelTicketByVisitorTransaction({ ticketId, clientId })

    if (result.error) {
        const { statusCode, message } = CANCEL_ERRORS[result.error]

        throw new AppError({
            statusCode,
            code: result.error,
            message,
            ...(result.error === 'TICKET_NOT_CANCELLABLE' ? { details: { status: result.status } } : {})
        })
    }

    return result.ticket
}
