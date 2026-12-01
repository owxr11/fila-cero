import * as service from './tickets.service.js'

export async function create(req, res) {
    const ticket = await service.createTicket(req.validated.body)

    return res.status(201).json({
        success: true,
        data: ticket,
        meta: {
            requestId: req.id
        }
    })
}

export async function cancel(req, res) {
    const ticket = await service.cancelTicketByVisitor({
        ticketId: req.validated.params.id,
        clientId: req.validated.body.clientId
    })

    return res.status(200).json({
        success: true,
        data: ticket,
        meta: {
            requestId: req.id
        }
    })
}
