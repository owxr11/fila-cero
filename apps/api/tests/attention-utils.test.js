import { describe, expect, it } from 'vitest'
import {
    averageAttentionMinutes,
    buildTimeline,
    minutesBetween,
    roundOneDecimal
} from '../src/modules/attention/attention.utils.js'

describe('buildTimeline', () => {
    it('ordena los eventos del más antiguo al más reciente', () => {
        const events = [
            { id: '3', type: 'STARTED', at: '2026-12-03T16:10:00.000Z' },
            { id: '1', type: 'CREATED', at: '2026-12-03T16:00:00.000Z' },
            { id: '2', type: 'CALLED', at: '2026-12-03T16:05:00.000Z' }
        ]

        expect(buildTimeline(events).map((event) => event.type)).toEqual(['CREATED', 'CALLED', 'STARTED'])
    })

    it('con la misma hora respeta el orden natural de los eventos', () => {
        const at = '2026-12-03T16:00:00.000Z'
        const events = [
            { id: '2', type: 'CALLED', at },
            { id: '1', type: 'CREATED', at }
        ]

        expect(buildTimeline(events).map((event) => event.type)).toEqual(['CREATED', 'CALLED'])
    })

    it('manda al final los eventos sin hora y no modifica la lista original', () => {
        const events = [
            { id: '2', type: 'CALLED', at: null },
            { id: '1', type: 'CREATED', at: '2026-12-03T16:00:00.000Z' }
        ]

        expect(buildTimeline(events).map((event) => event.id)).toEqual(['1', '2'])
        expect(events[0].id).toBe('2')
    })
})

describe('minutesBetween', () => {
    it('calcula los minutos entre dos fechas', () => {
        expect(minutesBetween('2026-12-03T16:00:00.000Z', '2026-12-03T16:07:30.000Z')).toBe(7.5)
    })

    it('devuelve null si falta una fecha o el resultado es negativo', () => {
        expect(minutesBetween(null, '2026-12-03T16:00:00.000Z')).toBeNull()
        expect(minutesBetween('2026-12-03T16:10:00.000Z', '2026-12-03T16:00:00.000Z')).toBeNull()
    })
})

describe('averageAttentionMinutes', () => {
    it('promedia solo los tickets con inicio y fin válidos', () => {
        const tickets = [
            { startedAt: '2026-12-03T16:00:00.000Z', finishedAt: '2026-12-03T16:10:00.000Z' },
            { startedAt: '2026-12-03T16:20:00.000Z', finishedAt: '2026-12-03T16:25:00.000Z' },
            { startedAt: null, finishedAt: '2026-12-03T16:30:00.000Z' }
        ]

        expect(averageAttentionMinutes(tickets)).toBe(7.5)
    })

    it('devuelve null si no hay ningún ticket calculable', () => {
        expect(averageAttentionMinutes([])).toBeNull()
    })
})

describe('roundOneDecimal', () => {
    it('redondea a un decimal y respeta el null', () => {
        expect(roundOneDecimal(7.46)).toBe(7.5)
        expect(roundOneDecimal(null)).toBeNull()
    })
})
