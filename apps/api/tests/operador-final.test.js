import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

// Se simulan los repositorios y la sesión para no tocar Firestore
vi.mock('../src/modules/attention/attention.repository.js', () => ({
    runInTransaction: vi.fn(),
    findTicketById: vi.fn(),
    findCounterById: vi.fn(),
    findActiveByCounter: vi.fn(),
    findFirstWaitingByService: vi.fn(),
    findDoneByOperator: vi.fn(),
    findEventsByTicket: vi.fn(),
    updateTicket: vi.fn(),
    updateCounter: vi.fn(),
    markRecalled: vi.fn(),
    recordEvent: vi.fn()
}))

vi.mock('../src/modules/users/user.repository.js', () => ({
    listUsers: vi.fn(),
    findByEmail: vi.fn(),
    findByEmailWithPassword: vi.fn(),
    findById: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn()
}))

vi.mock('../src/shared/security/session.js', () => ({
    verifySession: vi.fn(),
    forgetSession: vi.fn()
}))

const repository = await import('../src/modules/attention/attention.repository.js')
const userRepository = await import('../src/modules/users/user.repository.js')
const { app } = await import('../src/app.js')
const { signAccessToken } = await import('../src/shared/security/tokens.js')

const BASE = '/api/v1/attention'
const bearer = (role) => `Bearer ${signAccessToken({ sub: 'op-1', role })}`
const tx = {}

const counter = { id: 'c1', name: 'Módulo 1', active: true, open: true, serviceIds: ['s1'] }
const calledTicket = { id: 't1', serviceId: 's1', code: 'A-001', status: 'CALLED', counterId: 'c1', recallCount: 0 }
const waitingTicket = { ...calledTicket, status: 'WAITING', counterId: null }

const as = (method, url, role = 'OPERATOR') => request(app)[method](url).set('Authorization', bearer(role))

beforeEach(() => {
    vi.resetAllMocks()
    repository.runInTransaction.mockImplementation((operation) => operation(tx))
})

describe('permisos de las rutas nuevas', () => {
    const routes = [
        ['patch', `${BASE}/counter/c1`],
        ['post', `${BASE}/t1/recall`],
        ['get', `${BASE}/t1/events`],
        ['get', `${BASE}/mine`]
    ]

    it.each(routes)('%s %s responde 401 sin token', async (method, url) => {
        const response = await request(app)[method](url)
        expect(response.status).toBe(401)
    })

    it.each(routes)('%s %s responde 403 a VISITOR', async (method, url) => {
        const response = await as(method, url, 'VISITOR')
        expect(response.status).toBe(403)
    })
})

describe('abrir y pausar módulo', () => {
    const patch = (body) => as('patch', `${BASE}/counter/c1`).send(body)

    it('pausa un módulo libre', async () => {
        repository.findCounterById.mockResolvedValue(counter)
        repository.findActiveByCounter.mockResolvedValue(null)

        const response = await patch({ open: false })

        expect(response.status).toBe(200)
        expect(response.body.data.open).toBe(false)
        expect(repository.updateCounter).toHaveBeenCalledWith('c1', { open: false }, tx)
    })

    it('responde 409 COUNTER_BUSY si tiene un ticket activo', async () => {
        repository.findCounterById.mockResolvedValue(counter)
        repository.findActiveByCounter.mockResolvedValue({ id: 't1', code: 'A-001', status: 'CALLED' })

        const response = await patch({ open: false })

        expect(response.status).toBe(409)
        expect(response.body.error.code).toBe('COUNTER_BUSY')
        expect(repository.updateCounter).not.toHaveBeenCalled()
    })

    it('abrir un módulo no revisa tickets activos', async () => {
        repository.findCounterById.mockResolvedValue({ ...counter, open: false })

        const response = await patch({ open: true })

        expect(response.status).toBe(200)
        expect(repository.findActiveByCounter).not.toHaveBeenCalled()
        expect(repository.updateCounter).toHaveBeenCalledWith('c1', { open: true }, tx)
    })

    it('responde 404 si el módulo no existe', async () => {
        repository.findCounterById.mockResolvedValue(null)

        const response = await patch({ open: false })

        expect(response.status).toBe(404)
        expect(response.body.error.code).toBe('COUNTER_NOT_FOUND')
    })

    it('responde 400 si open no es booleano', async () => {
        const response = await patch({ open: 'si' })

        expect(response.status).toBe(400)
        expect(response.body.error.code).toBe('VALIDATION_ERROR')
    })

    it('un módulo en pausa no puede llamar tickets (409 COUNTER_PAUSED)', async () => {
        repository.findCounterById.mockResolvedValue({ ...counter, open: false })

        const response = await as('post', `${BASE}/call-next`).send({ counterId: 'c1' })

        expect(response.status).toBe(409)
        expect(response.body.error.code).toBe('COUNTER_PAUSED')
        expect(repository.findFirstWaitingByService).not.toHaveBeenCalled()
    })
})

describe('volver a llamar', () => {
    const recall = () => as('post', `${BASE}/t1/recall`).send({ counterId: 'c1' })

    it('repite el llamado y registra el evento RECALLED', async () => {
        repository.findTicketById.mockResolvedValue(calledTicket)
        repository.findCounterById.mockResolvedValue(counter)

        const response = await recall()

        expect(response.status).toBe(200)
        expect(response.body.data.recallCount).toBe(1)
        expect(repository.markRecalled).toHaveBeenCalledWith('t1', tx)
        expect(repository.recordEvent).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'RECALLED', from: 'CALLED', to: 'CALLED', operatorId: 'op-1' }),
            tx
        )
    })

    it('responde 409 TICKET_NOT_CALLED si el ticket no está llamado', async () => {
        repository.findTicketById.mockResolvedValue(waitingTicket)
        repository.findCounterById.mockResolvedValue(counter)

        const response = await recall()

        expect(response.status).toBe(409)
        expect(response.body.error.code).toBe('TICKET_NOT_CALLED')
        expect(repository.markRecalled).not.toHaveBeenCalled()
    })

    it('responde 404 si el ticket no existe', async () => {
        repository.findTicketById.mockResolvedValue(null)

        const response = await recall()

        expect(response.status).toBe(404)
        expect(response.body.error.code).toBe('TICKET_NOT_FOUND')
    })
})

describe('no se presentó (NO_SHOW)', () => {
    const cancel = (body) => as('post', `${BASE}/t1/cancel`).send(body)

    it('cancela un ticket llamado y guarda el motivo en el evento', async () => {
        repository.findTicketById.mockResolvedValue(calledTicket)
        repository.findCounterById.mockResolvedValue(counter)

        const response = await cancel({ counterId: 'c1', reason: 'NO_SHOW' })

        expect(response.status).toBe(200)
        expect(response.body.data.status).toBe('CANCELLED')
        expect(repository.updateTicket).toHaveBeenCalledWith(
            't1',
            expect.objectContaining({ status: 'CANCELLED', cancelledBy: 'OPERATOR' }),
            tx
        )
        expect(repository.recordEvent).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'CANCELLED', from: 'CALLED', reason: 'NO_SHOW' }),
            tx
        )
    })

    it('responde 409 NO_SHOW_REQUIRES_CALLED si el ticket sigue en espera', async () => {
        repository.findTicketById.mockResolvedValue(waitingTicket)

        const response = await cancel({ reason: 'NO_SHOW' })

        expect(response.status).toBe(409)
        expect(response.body.error.code).toBe('NO_SHOW_REQUIRES_CALLED')
        expect(repository.updateTicket).not.toHaveBeenCalled()
    })

    it('rechaza motivos que no existen con 400', async () => {
        const response = await cancel({ reason: 'OTRO' })

        expect(response.status).toBe(400)
        expect(response.body.error.code).toBe('VALIDATION_ERROR')
    })

    it('cancelar sin motivo sigue funcionando y guarda reason en null', async () => {
        repository.findTicketById.mockResolvedValue(waitingTicket)

        const response = await cancel({})

        expect(response.status).toBe(200)
        expect(repository.recordEvent).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'CANCELLED', reason: null }),
            tx
        )
    })
})

describe('bitácora del ticket', () => {
    it('devuelve los eventos en orden con el nombre del módulo y del operador', async () => {
        repository.findTicketById.mockResolvedValue(calledTicket)
        repository.findEventsByTicket.mockResolvedValue([
            { id: 'e2', type: 'CALLED', from: 'WAITING', to: 'CALLED', reason: null, counterId: 'c1', operatorId: 'op-1', at: '2026-12-03T16:05:00.000Z' },
            { id: 'e1', type: 'CREATED', from: null, to: 'WAITING', reason: null, counterId: null, operatorId: null, at: '2026-12-03T16:00:00.000Z' }
        ])
        repository.findCounterById.mockResolvedValue(counter)
        userRepository.findById.mockResolvedValue({ id: 'op-1', name: 'Operador Demo' })

        const response = await as('get', `${BASE}/t1/events`)

        expect(response.status).toBe(200)
        expect(response.body.data.code).toBe('A-001')
        expect(response.body.data.events.map((event) => event.type)).toEqual(['CREATED', 'CALLED'])
        expect(response.body.data.events[1].counterName).toBe('Módulo 1')
        expect(response.body.data.events[1].operatorName).toBe('Operador Demo')
    })

    it('responde 404 si el ticket no existe', async () => {
        repository.findTicketById.mockResolvedValue(null)

        const response = await as('get', `${BASE}/nadie/events`)

        expect(response.status).toBe(404)
        expect(repository.findEventsByTicket).not.toHaveBeenCalled()
    })
})

describe('mis atenciones de hoy', () => {
    it('lista lo que terminó el operador con su promedio de atención', async () => {
        repository.findDoneByOperator.mockResolvedValue([
            { id: 't1', code: 'A-001', serviceName: 'Caja', counterId: 'c1', startedAt: '2026-12-03T16:00:00.000Z', finishedAt: '2026-12-03T16:10:00.000Z' },
            { id: 't2', code: 'A-002', serviceName: 'Caja', counterId: 'c1', startedAt: '2026-12-03T16:20:00.000Z', finishedAt: '2026-12-03T16:25:00.000Z' }
        ])

        const response = await as('get', `${BASE}/mine`)

        expect(response.status).toBe(200)
        expect(repository.findDoneByOperator).toHaveBeenCalledWith('op-1', expect.any(String))
        expect(response.body.data.attended).toBe(2)
        expect(response.body.data.averageAttentionMinutes).toBe(7.5)
        expect(response.body.data.tickets[0].code).toBe('A-002')
    })

    it('sin atenciones devuelve cero y promedio null', async () => {
        repository.findDoneByOperator.mockResolvedValue([])

        const response = await as('get', `${BASE}/mine`)

        expect(response.status).toBe(200)
        expect(response.body.data).toMatchObject({ attended: 0, averageAttentionMinutes: null, tickets: [] })
    })
})

