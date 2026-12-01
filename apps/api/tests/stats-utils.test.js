import { describe, expect, it } from 'vitest'
import {
    averageAttentionMinutes,
    averageWaitMinutes,
    buildCounterStats,
    buildOperatorStats,
    buildTicketsByHour,
    buildTodayStats,
    extractHourInTimezone,
    findPeakHour,
    waitMinutes
} from '../src/modules/stats/stats.utils.js'

//zona horaria del centro de mexico
const cdmx = (hour, minute = 0) => new Date(Date.UTC(2026, 10, 30, hour + 6, minute)).toISOString()

function makeTicket({
    status = 'DONE',
    counterId = 'm1',
    operatorId = 'op1',
    createdHour = 9,
    createdMin = 0,
    waitMin = 6,
    prepMin = 1,
    attentionMin = 4
} = {}) {
    const createdAt = cdmx(createdHour, createdMin)
    const calledAt = waitMin !== null ? cdmx(createdHour, createdMin + waitMin) : null
    const startedAt = calledAt && prepMin !== null ? cdmx(createdHour, createdMin + waitMin + prepMin) : null
    const finishedAt = status === 'DONE' && startedAt && attentionMin !== null
        ? cdmx(createdHour, createdMin + waitMin + prepMin + attentionMin)
        : null
    const cancelledAt = status === 'CANCELLED'
        ? cdmx(createdHour, createdMin + (waitMin ?? 0))
        : null

    return {
        id: `t-${createdHour}-${createdMin}`,
        serviceId: 's1',
        status,
        counterId,
        operatorId,
        createdAt,
        calledAt,
        startedAt,
        finishedAt,
        cancelledAt
    }
}

describe('promedios de espera y atención', () => {
    it('calcula espera desde emisión hasta llamado e ignora tickets sin llamado', () => {
        const tickets = [
            makeTicket({ status: 'DONE', waitMin: 4 }),
            makeTicket({ status: 'IN_SERVICE', waitMin: 10, attentionMin: null }),
            makeTicket({ status: 'WAITING', counterId: null, operatorId: null, waitMin: null, prepMin: null, attentionMin: null }),
            { createdAt: cdmx(10, 10), calledAt: cdmx(10, 5) }
        ]

        expect(waitMinutes(tickets[0])).toBe(4)
        expect(waitMinutes(tickets[2])).toBeNull()
        expect(averageWaitMinutes(tickets)).toBe(7)
    })

    it('calcula atención promedio solo de tickets DONE entre inicio y fin', () => {
        const tickets = [
            makeTicket({ status: 'DONE', attentionMin: 3 }),
            makeTicket({ status: 'DONE', attentionMin: 8 }),
            makeTicket({ status: 'CANCELLED', attentionMin: null }),
            makeTicket({ status: 'IN_SERVICE', attentionMin: null })
        ]

        expect(averageAttentionMinutes(tickets)).toBe(5.5)
    })

    it('acepta Timestamps de Firestore en espera y atención', () => {
        const ts = (minute) => ({ toMillis: () => Date.UTC(2026, 10, 30, 15, minute) })
        const ticket = {
            status: 'DONE',
            createdAt: ts(0),
            calledAt: ts(5),
            startedAt: ts(6),
            finishedAt: ts(10)
        }

        expect(averageWaitMinutes([ticket])).toBe(5)
        expect(averageAttentionMinutes([ticket])).toBe(4)
    })

    it('calcula tiempos promedio por módulo y por operador', () => {
        const tickets = [
            makeTicket({ status: 'DONE', counterId: 'm1', operatorId: 'op1', waitMin: 4, attentionMin: 6 }),
            makeTicket({ status: 'DONE', counterId: 'm1', operatorId: 'op2', waitMin: 8, attentionMin: 4 }),
            makeTicket({ status: 'DONE', counterId: 'm2', operatorId: 'op1', waitMin: 10, attentionMin: 12 }),
            makeTicket({ status: 'CANCELLED', counterId: 'm2', operatorId: 'op2', waitMin: 6, prepMin: null, attentionMin: null }),
            makeTicket({ status: 'WAITING', counterId: null, operatorId: null, waitMin: null, prepMin: null, attentionMin: null })
        ]

        expect(buildCounterStats(tickets, { m1: 'Módulo 1', m2: 'Módulo 2', m3: 'Módulo 3' }, ['m1', 'm2', 'm3'])).toEqual([
            {
                counterId: 'm1',
                counterName: 'Módulo 1',
                attended: 2,
                cancelled: 0,
                averageWaitMinutes: 6,
                averageAttentionMinutes: 5
            },
            {
                counterId: 'm2',
                counterName: 'Módulo 2',
                attended: 1,
                cancelled: 1,
                averageWaitMinutes: 8,
                averageAttentionMinutes: 12
            },
            {
                counterId: 'm3',
                counterName: 'Módulo 3',
                attended: 0,
                cancelled: 0,
                averageWaitMinutes: null,
                averageAttentionMinutes: null
            }
        ])

        expect(buildOperatorStats(tickets, { op1: 'Ana Operadora', op2: 'Luis Operador' })).toEqual([
            {
                operatorId: 'op1',
                operatorName: 'Ana Operadora',
                attended: 2,
                cancelled: 0,
                averageWaitMinutes: 7,
                averageAttentionMinutes: 9
            },
            {
                operatorId: 'op2',
                operatorName: 'Luis Operador',
                attended: 1,
                cancelled: 1,
                averageWaitMinutes: 7,
                averageAttentionMinutes: 4
            }
        ])
    })
})

describe('tickets por hora y horas pico', () => {
    it('extrae la hora usando zona horaria de México y no UTC', () => {
        expect(extractHourInTimezone('2026-11-30T06:00:00.000Z')).toBe(0)
        expect(extractHourInTimezone('2026-11-30T15:30:00.000Z')).toBe(9)
        expect(extractHourInTimezone('2026-11-30T03:00:00.000Z')).toBe(21)
    })

    it('agrupa emitidos, atendidos y cancelados por hora e identifica la hora pico', () => {
        const tickets = [
            makeTicket({ status: 'DONE', createdHour: 9, createdMin: 5 }),
            makeTicket({ status: 'DONE', createdHour: 11, createdMin: 0 }),
            makeTicket({ status: 'DONE', createdHour: 11, createdMin: 15 }),
            makeTicket({ status: 'CANCELLED', createdHour: 11, createdMin: 30, prepMin: null, attentionMin: null }),
            makeTicket({ status: 'WAITING', counterId: null, operatorId: null, createdHour: 14, createdMin: 0, waitMin: null, prepMin: null, attentionMin: null })
        ]

        const byHour = buildTicketsByHour(tickets)
        const peak = findPeakHour(byHour)

        expect(byHour).toHaveLength(24)
        expect(byHour[9]).toEqual({ hour: 9, label: '09:00', issued: 1, attended: 1, cancelled: 0 })
        expect(byHour[11]).toEqual({ hour: 11, label: '11:00', issued: 3, attended: 2, cancelled: 1 })
        expect(byHour[14]).toEqual({ hour: 14, label: '14:00', issued: 1, attended: 0, cancelled: 0 })
        expect(peak).toEqual({ hour: 11, label: '11:00', issued: 3 })
    })
})

describe('día sin datos', () => {
    it('devuelve ceros, promedios en null, sin hora pico y sin NaN', () => {
        const stats = buildTodayStats({
            date: '2026-11-30',
            tickets: [],
            counterNames: { m1: 'Módulo 1' },
            counterIds: ['m1'],
            operatorNames: { op1: 'Operador Demo' }
        })

        expect(stats.totals).toEqual({
            issued: 0,
            attended: 0,
            cancelled: 0,
            waiting: 0,
            inProgress: 0,
            averageWaitMinutes: null,
            averageAttentionMinutes: null
        })
        expect(stats.byHour).toHaveLength(24)
        expect(stats.byHour.every((bucket) => bucket.issued === 0 && bucket.attended === 0 && bucket.cancelled === 0)).toBe(true)
        expect(stats.peakHour).toBeNull()
        expect(stats.byOperator).toEqual([])
        expect(stats.byCounter).toEqual([
            {
                counterId: 'm1',
                counterName: 'Módulo 1',
                attended: 0,
                cancelled: 0,
                averageWaitMinutes: null,
                averageAttentionMinutes: null
            }
        ])
    })
})
