import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

vi.mock('../src/modules/tickets/tickets.repository.js', () => ({
    createTicketTransaction: vi.fn(),
    cancelTicketByVisitorTransaction: vi.fn()
}))

const repository = await import('../src/modules/tickets/tickets.repository.js')
const { cancelTicketByVisitor } = await import('../src/modules/tickets/tickets.service.js')
const { visitorCancelError } = await import('../src/modules/tickets/tickets.utils.js')
const { cancelTicketSchema } = await import('../src/modules/tickets/tickets.schema.js')
const { app } = await import('../src/app.js')

const CLIENT_ID = 'cliente-12345'
const waiting = { clientId: CLIENT_ID, status: 'WAITING', serviceId: 's1', code: 'A-001' }
const cancelled = { id: 't1', serviceId: 's1', code: 'A-001', number: 1, status: 'CANCELLED' }

beforeEach(() => {
    vi.resetAllMocks()
})

describe('visitorCancelError', () => {
    it('permite cancelar el propio ticket en espera', () => {
        expect(visitorCancelError(waiting, CLIENT_ID)).toBeNull()
    })

    it('rechaza un ticket que no existe', () => {
        expect(visitorCancelError(null, CLIENT_ID)).toBe('TICKET_NOT_FOUND')
    })

    it('rechaza el ticket de otro visitante y los tickets viejos sin clientId', () => {
        expect(visitorCancelError(waiting, 'otro-cliente-999')).toBe('TICKET_NOT_OWNED')
        expect(visitorCancelError({ status: 'WAITING' }, CLIENT_ID)).toBe('TICKET_NOT_OWNED')
    })

    it.each(['CALLED', 'IN_SERVICE', 'DONE', 'CANCELLED'])('rechaza un ticket en estado %s', (status) => {
        expect(visitorCancelError({ ...waiting, status }, CLIENT_ID)).toBe('TICKET_NOT_CANCELLABLE')
    })
})

describe('cancelTicketSchema', () => {
    const valid = { params: { id: 'abc123' }, body: { clientId: CLIENT_ID } }

    it('acepta un id y un clientId válidos', () => {
        expect(cancelTicketSchema.safeParse(valid).success).toBe(true)
    })

    it.each([
        ['sin clientId', { ...valid, body: {} }, ['body', 'clientId']],
        ['clientId muy corto', { ...valid, body: { clientId: 'abc' } }, ['body', 'clientId']],
        ['clientId con caracteres raros', { ...valid, body: { clientId: 'cliente 123!' } }, ['body', 'clientId']],
        ['id con caracteres inválidos', { ...valid, params: { id: '../tickets' } }, ['params', 'id']]
    ])('rechaza %s', (_case, input, path) => {
        const result = cancelTicketSchema.safeParse(input)

        expect(result.success).toBe(false)
        expect(result.error.issues[0].path).toEqual(path)
    })
})

describe('cancelTicketByVisitor (service)', () => {
    it('devuelve el ticket cancelado', async () => {
        repository.cancelTicketByVisitorTransaction.mockResolvedValue({ ticket: cancelled })

        await expect(cancelTicketByVisitor({ ticketId: 't1', clientId: CLIENT_ID })).resolves.toEqual(cancelled)
        expect(repository.cancelTicketByVisitorTransaction).toHaveBeenCalledWith({ ticketId: 't1', clientId: CLIENT_ID })
    })

    it.each([
        ['TICKET_NOT_FOUND', 404],
        ['TICKET_NOT_OWNED', 403],
        ['TICKET_NOT_CANCELLABLE', 409]
    ])('convierte %s en %s', async (error, statusCode) => {
        repository.cancelTicketByVisitorTransaction.mockResolvedValue({ error, status: 'CALLED' })

        await expect(cancelTicketByVisitor({ ticketId: 't1', clientId: CLIENT_ID }))
            .rejects.toMatchObject({ statusCode, code: error })
    })
})

describe('POST /tickets/:id/cancel', () => {
    const url = '/api/v1/tickets/t1/cancel'

    it('es público y cancela el turno del visitante', async () => {
        repository.cancelTicketByVisitorTransaction.mockResolvedValue({ ticket: cancelled })

        const response = await request(app).post(url).send({ clientId: CLIENT_ID })

        expect(response.status).toBe(200)
        expect(response.body.success).toBe(true)
        expect(response.body.data.status).toBe('CANCELLED')
    })

    it('responde 403 si el turno es de otro visitante', async () => {
        repository.cancelTicketByVisitorTransaction.mockResolvedValue({ error: 'TICKET_NOT_OWNED', status: 'WAITING' })

        const response = await request(app).post(url).send({ clientId: 'otro-cliente-999' })

        expect(response.status).toBe(403)
        expect(response.body.error.code).toBe('TICKET_NOT_OWNED')
    })

    it('responde 409 con el estado actual si ya lo llamaron', async () => {
        repository.cancelTicketByVisitorTransaction.mockResolvedValue({ error: 'TICKET_NOT_CANCELLABLE', status: 'CALLED' })

        const response = await request(app).post(url).send({ clientId: CLIENT_ID })

        expect(response.status).toBe(409)
        expect(response.body.error.code).toBe('TICKET_NOT_CANCELLABLE')
        expect(response.body.error.details).toEqual({ status: 'CALLED' })
    })

    it('responde 400 sin clientId y no toca la base', async () => {
        const response = await request(app).post(url).send({})

        expect(response.status).toBe(400)
        expect(response.body.error.code).toBe('VALIDATION_ERROR')
        expect(repository.cancelTicketByVisitorTransaction).not.toHaveBeenCalled()
    })
})
