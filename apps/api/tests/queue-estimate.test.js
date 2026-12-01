import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

// La prueba no toca Firestore: se simula el repositorio y la configuración de Firebase
vi.mock('../src/config/firebase.js', () => ({
    db: { collection: () => ({}) },
    COLLECTIONS: {
        organizations: 'organizations',
        users: 'users',
        refreshTokens: 'refreshTokens',
        services: 'services',
        counters: 'counters',
        tickets: 'tickets',
        dailyStats: 'dailyStats',
        serviceEvents: 'serviceEvents'
    }
}))

vi.mock('../src/modules/queue/queue.repository.js', () => ({
    findTicketById: vi.fn(),
    findServiceById: vi.fn(),
    findWaiting: vi.fn(),
    findInProgress: vi.fn(),
    findRecentFinished: vi.fn(),
    findActiveCountersByServiceId: vi.fn(),
    findCounterById: vi.fn()
}))

import { app } from '../src/app.js'
import * as repository from '../src/modules/queue/queue.repository.js'

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000)

// Atenciones de 6 minutos, terminadas hace 10, 20, 30, 40 y 50 minutos
const history = [10, 20, 30, 40, 50].map((finishedAgo) => ({
    startedAt: minutesAgo(finishedAgo + 6),
    finishedAt: minutesAgo(finishedAgo)
}))

beforeEach(() => {
    vi.resetAllMocks()
    repository.findTicketById.mockResolvedValue({
        id: 'ticket-5', serviceId: 'srv-1', serviceName: 'Caja', number: 5, code: 'A-005',
        dayKey: '2026-11-30', status: 'WAITING', counterId: null, counterName: null
    })
    repository.findServiceById.mockResolvedValue({ id: 'srv-1', name: 'Caja' })
    repository.findWaiting.mockResolvedValue([
        { id: 't-1', code: 'A-001', number: 1 },
        { id: 't-2', code: 'A-002', number: 2 },
        { id: 't-3', code: 'A-003', number: 3 },
        { id: 't-5', code: 'A-005', number: 5 }
    ])
    repository.findInProgress.mockResolvedValue([])
    repository.findRecentFinished.mockResolvedValue(history)
    repository.findActiveCountersByServiceId.mockResolvedValue([{ id: 'cnt-1', name: 'Módulo 1' }])
    repository.findCounterById.mockResolvedValue({ id: 'cnt-1', name: 'Módulo 1' })
})

describe('GET /api/v1/queue/tickets/:id · estimador final', () => {
    it('devuelve un rango aproximado y las atenciones que se usaron', async () => {
        const response = await request(app).get('/api/v1/queue/tickets/ticket-5')

        expect(response.status).toBe(200)
        expect(response.body.data.ahead).toBe(3)

        // 6 min * 3 personas / 1 módulo = 18 -> rango de ±25 % redondeado de 5 en 5
        expect(response.body.data.estimate).toMatchObject({
            status: 'OK',
            minMinutes: 15,
            maxMinutes: 25,
            rangeText: 'entre 15 y 25 minutos (aproximado)',
            isDefault: false,
            ticketsSampled: 5,
            openCounters: 1
        })
    })

    it('pide al repositorio hasta 20 atenciones recientes', async () => {
        await request(app).get('/api/v1/queue/tickets/ticket-5')

        expect(repository.findRecentFinished).toHaveBeenCalledWith('srv-1', 20)
    })

    it('sin módulos abiertos no inventa una espera', async () => {
        repository.findActiveCountersByServiceId.mockResolvedValue([])

        const response = await request(app).get('/api/v1/queue/tickets/ticket-5')

        expect(response.status).toBe(200)
        expect(response.body.data.estimate.status).toBe('NO_OPEN_COUNTERS')
        expect(response.body.data.estimate.minMinutes).toBeNull()
        expect(response.body.data.estimate.rangeText).toBe('Sin módulos abiertos por ahora')
    })

    it('sin historial reciente usa 5 minutos por persona', async () => {
        repository.findRecentFinished.mockResolvedValue([])

        const response = await request(app).get('/api/v1/queue/tickets/ticket-5')

        // 5 min * 3 personas = 15; sin historial el rango es de ±50 %
        expect(response.body.data.estimate).toMatchObject({ isDefault: true, ticketsSampled: 0, rangeText: 'entre 10 y 25 minutos (aproximado)' })
    })
})

describe('GET /api/v1/queue · estimador final y turno llamado', () => {
    it('incluye el rango de la fila y la hora en que se llamó al turno actual', async () => {
        const calledAt = '2026-11-30T12:00:00.000Z'
        repository.findInProgress.mockResolvedValue([
            { id: 't-4', code: 'A-004', number: 4, counterId: 'cnt-1', calledAt, recalledAt: null }
        ])

        const response = await request(app).get('/api/v1/queue?serviceId=srv-1')

        expect(response.status).toBe(200)
        expect(response.body.data.estimate.status).toBe('OK')
        expect(response.body.data.estimate.rangeText).toMatch(/aproximado/)
        expect(response.body.data.current).toMatchObject({ code: 'A-004', calledAt, recalledAt: null })
    })
})