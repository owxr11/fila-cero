import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

vi.mock('../src/modules/stats/stats.repository.js', () => ({
    findTicketsByDay: vi.fn(),
    findOperatorIdsByTicketIds: vi.fn()
}))

vi.mock('../src/modules/services/service.repository.js', () => ({
    findAll: vi.fn(),
    findById: vi.fn(),
    findManyByIds: vi.fn(),
    create: vi.fn(),
    update: vi.fn()
}))

vi.mock('../src/modules/counters/counter.repository.js', () => ({
    findAll: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn()
}))

vi.mock('../src/modules/users/user.repository.js', () => ({
    listUsers: vi.fn(),
    findByEmail: vi.fn(),
    findByEmailWithPassword: vi.fn(),
    findById: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn()
}))

const statsRepository = await import('../src/modules/stats/stats.repository.js')
const serviceRepository = await import('../src/modules/services/service.repository.js')
const counterRepository = await import('../src/modules/counters/counter.repository.js')
const userRepository = await import('../src/modules/users/user.repository.js')
const { app } = await import('../src/app.js')
const { signAccessToken } = await import('../src/shared/security/tokens.js')

const URL = '/api/v1/stats/today'
const bearer = (role) => `Bearer ${signAccessToken({ sub: `${role.toLowerCase()}-1`, role })}`

beforeEach(() => {
    vi.resetAllMocks()
    serviceRepository.findAll.mockResolvedValue([
        { id: 's1', name: 'Caja', prefix: 'A', active: true },
        { id: 's2', name: 'Trámites', prefix: 'B', active: true }
    ])
    counterRepository.findAll.mockResolvedValue([
        { id: 'm1', name: 'Módulo 1', serviceIds: ['s1'], active: true },
        { id: 'm2', name: 'Módulo 2', serviceIds: ['s2'], active: true }
    ])
    userRepository.listUsers.mockResolvedValue([
        { id: 'op1', name: 'Operador Uno', role: 'OPERATOR', active: true },
        { id: 'admin-1', name: 'Admin Demo', role: 'ADMIN', active: true }
    ])
    statsRepository.findOperatorIdsByTicketIds.mockResolvedValue({})
})

describe('permisos de GET /stats/today', () => {
    it('responde 401 sin token', async () => {
        const response = await request(app).get(URL)

        expect(response.status).toBe(401)
        expect(statsRepository.findTicketsByDay).not.toHaveBeenCalled()
    })

    it.each(['VISITOR', 'OPERATOR'])('responde 403 a %s', async (role) => {
        const response = await request(app)
            .get(URL)
            .set('Authorization', bearer(role))

        expect(response.status).toBe(403)
        expect(response.body.error.code).toBe('FORBIDDEN')
        expect(statsRepository.findTicketsByDay).not.toHaveBeenCalled()
    })

    it('permite consultar indicadores a un ADMIN', async () => {
        statsRepository.findTicketsByDay.mockResolvedValue([])

        const response = await request(app)
            .get(URL)
            .set('Authorization', bearer('ADMIN'))

        expect(response.status).toBe(200)
        expect(response.body.success).toBe(true)
        expect(response.body.data.totals.issued).toBe(0)
        expect(response.body.data.totals.averageWaitMinutes).toBeNull()
        expect(response.body.data.totals.averageAttentionMinutes).toBeNull()
        expect(response.body.data.peakHour).toBeNull()
        expect(response.body.data.byHour).toHaveLength(24)
    })
})

describe('validación y cálculo de GET /stats/today', () => {
    it.each([
        ['serviceId vacío', 'serviceId='],
        ['serviceId con caracteres inválidos', 'serviceId=s1/../otro']
    ])('responde 400 con %s', async (_case, query) => {
        const response = await request(app)
            .get(`${URL}?${query}`)
            .set('Authorization', bearer('ADMIN'))

        expect(response.status).toBe(400)
        expect(response.body.error.code).toBe('VALIDATION_ERROR')
    })

    it('responde 404 si el serviceId no existe en el catálogo', async () => {
        statsRepository.findTicketsByDay.mockResolvedValue([])

        const response = await request(app)
            .get(`${URL}?serviceId=inexistente`)
            .set('Authorization', bearer('ADMIN'))

        expect(response.status).toBe(404)
        expect(response.body.error.code).toBe('SERVICE_NOT_FOUND')
    })

    it('filtra por servicio y devuelve promedios por módulo, por operador y hora pico', async () => {
        statsRepository.findTicketsByDay.mockResolvedValue([
            {
                id: 't1',
                serviceId: 's1',
                status: 'DONE',
                counterId: 'm1',
                operatorId: 'op1',
                createdAt: '2026-11-30T16:00:00.000Z',
                calledAt: '2026-11-30T16:05:00.000Z',
                startedAt: '2026-11-30T16:06:00.000Z',
                finishedAt: '2026-11-30T16:12:00.000Z',
                cancelledAt: null
            },
            {
                id: 't2',
                serviceId: 's1',
                status: 'CANCELLED',
                counterId: 'm1',
                operatorId: null,
                createdAt: '2026-11-30T16:20:00.000Z',
                calledAt: '2026-11-30T16:29:00.000Z',
                startedAt: null,
                finishedAt: null,
                cancelledAt: '2026-11-30T16:30:00.000Z'
            }
        ])
        statsRepository.findOperatorIdsByTicketIds.mockResolvedValue({ t2: 'op1' })

        const response = await request(app)
            .get(`${URL}?serviceId=s1`)
            .set('Authorization', bearer('ADMIN'))

        expect(response.status).toBe(200)
        expect(statsRepository.findTicketsByDay).toHaveBeenCalledWith({
            date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            serviceId: 's1'
        })
        expect(statsRepository.findOperatorIdsByTicketIds).toHaveBeenCalledWith(['t2'])

        expect(response.body.data).toMatchObject({
            serviceId: 's1',
            serviceName: 'Caja',
            totals: {
                issued: 2,
                attended: 1,
                cancelled: 1,
                waiting: 0,
                inProgress: 0,
                averageWaitMinutes: 7,
                averageAttentionMinutes: 6
            },
            peakHour: {
                hour: 10,
                label: '10:00',
                issued: 2
            }
        })

        expect(response.body.data.byCounter).toEqual([
            {
                counterId: 'm1',
                counterName: 'Módulo 1',
                attended: 1,
                cancelled: 1,
                averageWaitMinutes: 7,
                averageAttentionMinutes: 6
            }
        ])
        expect(response.body.data.byOperator).toEqual([
            {
                operatorId: 'op1',
                operatorName: 'Operador Uno',
                attended: 1,
                cancelled: 1,
                averageWaitMinutes: 7,
                averageAttentionMinutes: 6
            }
        ])
    })

    it('no consulta serviceEvents cuando los tickets ya incluyen operatorId', async () => {
        statsRepository.findTicketsByDay.mockResolvedValue([
            {
                id: 't1',
                serviceId: 's1',
                status: 'DONE',
                counterId: 'm1',
                operatorId: 'op1',
                createdAt: '2026-11-30T15:00:00.000Z',
                calledAt: '2026-11-30T15:04:00.000Z',
                startedAt: '2026-11-30T15:05:00.000Z',
                finishedAt: '2026-11-30T15:10:00.000Z',
                cancelledAt: null
            }
        ])

        const response = await request(app)
            .get(URL)
            .set('Authorization', bearer('ADMIN'))

        expect(response.status).toBe(200)
        expect(statsRepository.findOperatorIdsByTicketIds).not.toHaveBeenCalled()
    })
})
