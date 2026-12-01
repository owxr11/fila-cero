// código nuevo
import { describe, expect, it } from 'vitest'
import {
    ESTIMATOR_RULES,
    countOpenCounters,
    estimateWaitRange
} from '../src/modules/queue/queue.estimator.js'

const NOW = new Date('2026-11-30T12:00:00.000Z')
const minutesAgo = (minutes) => new Date(NOW.getTime() - minutes * 60 * 1000)

// Atención que terminó hace `finishedAgo` minutos y duró `duration` minutos
const attention = (finishedAgo, duration) => ({
    startedAt: minutesAgo(finishedAgo + duration),
    finishedAt: minutesAgo(finishedAgo)
})

const openCounter = { active: true, open: true }
const pausedCounter = { active: true, open: false }
const inactiveCounter = { active: false, open: true }

// 6 atenciones normales de 6 minutos (el promedio es 6)
const normalHistory = Array.from({ length: 6 }, (_, index) => attention(10 + index * 10, 6))

describe('estimateWaitRange · rango', () => {
    it('da un rango y no un número exacto: 3 personas, 6 min, 1 módulo -> entre 15 y 25', () => {
        const result = estimateWaitRange({ ahead: 3, counters: [openCounter], recentTickets: normalHistory, now: NOW })

        // 6 min * 3 personas / 1 módulo = 18; con 6 atenciones el rango es de ±25 % y se redondea de 5 en 5
        expect(result.status).toBe('OK')
        expect(result.estimatedMinutes).toBe(18)
        expect(result.minMinutes).toBe(15)
        expect(result.maxMinutes).toBe(25)
        expect(result.rangeText).toBe('entre 15 y 25 minutos (aproximado)')
        expect(result.minMinutes).toBeLessThan(result.maxMinutes)
    })

    it('el centro siempre queda dentro del rango', () => {
        for (const ahead of [1, 2, 3, 5, 8, 13]) {
            const result = estimateWaitRange({ ahead, counters: [openCounter, openCounter], recentTickets: normalHistory, now: NOW })

            expect(result.estimatedMinutes).toBeGreaterThanOrEqual(result.minMinutes)
            expect(result.estimatedMinutes).toBeLessThanOrEqual(result.maxMinutes)
        }
    })

    it('con pocas atenciones (1 a 4) el rango es más ancho que con 5 o más', () => {
        const few = estimateWaitRange({ ahead: 5, counters: [openCounter], recentTickets: normalHistory.slice(0, 2), now: NOW })
        const many = estimateWaitRange({ ahead: 5, counters: [openCounter], recentTickets: normalHistory, now: NOW })

        expect(few.maxMinutes - few.minMinutes).toBeGreaterThan(many.maxMinutes - many.minMinutes)
    })

    it('si el rango termina en 5 minutos o menos lo muestra como "menos de 5 minutos"', () => {
        const result = estimateWaitRange({
            ahead: 1,
            counters: [openCounter, openCounter],
            recentTickets: [attention(10, 2), attention(20, 2), attention(30, 2), attention(40, 2), attention(50, 2)],
            now: NOW
        })

        expect(result.minMinutes).toBe(0)
        expect(result.maxMinutes).toBe(5)
        expect(result.rangeText).toBe('menos de 5 minutos (aproximado)')
    })

    it('sin personas delante no hay espera', () => {
        const result = estimateWaitRange({ ahead: 0, counters: [openCounter], recentTickets: normalHistory, now: NOW })

        expect(result.status).toBe('NO_WAIT')
        expect(result.minMinutes).toBe(0)
        expect(result.maxMinutes).toBe(0)
        expect(result.rangeText).toBe('Sin espera')
    })

    it('dos módulos abiertos reparten la fila: la espera baja a la mitad', () => {
        const one = estimateWaitRange({ ahead: 4, counters: [openCounter], recentTickets: normalHistory, now: NOW })
        const two = estimateWaitRange({ ahead: 4, counters: [openCounter, openCounter], recentTickets: normalHistory, now: NOW })

        expect(one.estimatedMinutes).toBe(24)
        expect(two.estimatedMinutes).toBe(12)
    })
})

describe('estimateWaitRange · valores extremos', () => {
    it('descarta atenciones de 1 segundo y de 2 horas', () => {
        const extremes = [attention(15, 1 / 60), attention(25, 120)]

        const result = estimateWaitRange({
            ahead: 3,
            counters: [openCounter],
            recentTickets: [...extremes, ...normalHistory],
            now: NOW
        })

        expect(result.discardedExtreme).toBe(2)
        expect(result.ticketsSampled).toBe(normalHistory.length)
        // Si no se hubieran descartado, el promedio se iría muy arriba de 6 minutos
        expect(result.averageDurationMinutes).toBe(6)
        expect(result.estimatedMinutes).toBe(18)
    })

    it('respeta los límites: 30 segundos y 60 minutos todavía cuentan', () => {
        const result = estimateWaitRange({
            ahead: 1,
            counters: [openCounter],
            recentTickets: [
                attention(10, ESTIMATOR_RULES.minValidMinutes),
                attention(20, ESTIMATOR_RULES.maxValidMinutes)
            ],
            now: NOW
        })

        expect(result.ticketsSampled).toBe(2)
        expect(result.discardedExtreme).toBe(0)
    })

    it('si todas las atenciones son extremas se comporta como si no hubiera historial', () => {
        const result = estimateWaitRange({
            ahead: 2,
            counters: [openCounter],
            recentTickets: [attention(10, 1 / 60), attention(20, 180)],
            now: NOW
        })

        expect(result.isDefault).toBe(true)
        expect(result.ticketsSampled).toBe(0)
        expect(result.averageDurationMinutes).toBe(ESTIMATOR_RULES.defaultMinutesPerPerson)
    })
})

describe('estimateWaitRange · solo atenciones recientes', () => {
    it('ignora las atenciones que terminaron hace más de 2 horas', () => {
        const old = [attention(130, 30), attention(200, 30)]

        const result = estimateWaitRange({
            ahead: 3,
            counters: [openCounter],
            recentTickets: [...normalHistory, ...old],
            now: NOW
        })

        expect(result.discardedOld).toBe(2)
        expect(result.averageDurationMinutes).toBe(6)
    })

    it('usa como máximo las 20 atenciones más recientes', () => {
        // 20 recientes de 4 minutos y 5 más viejas (pero dentro de las 2 horas) de 10 minutos
        const recent = Array.from({ length: 20 }, (_, index) => attention(1 + index, 4))
        const older = Array.from({ length: 5 }, (_, index) => attention(30 + index, 10))

        const result = estimateWaitRange({
            ahead: 2,
            counters: [openCounter],
            recentTickets: [...older, ...recent],  // llegan desordenadas
            now: NOW
        })

        expect(result.ticketsSampled).toBe(20)
        expect(result.averageDurationMinutes).toBe(4)
    })
})

describe('estimateWaitRange · módulos abiertos y en pausa', () => {
    it('countOpenCounters cuenta solo los activos y no pausados', () => {
        expect(countOpenCounters([openCounter, pausedCounter, inactiveCounter, openCounter])).toBe(2)
        expect(countOpenCounters([])).toBe(0)
        expect(countOpenCounters(undefined)).toBe(0)
    })

    it('un módulo que no trae los campos active/open se considera abierto (datos antiguos)', () => {
        expect(countOpenCounters([{ id: 'cnt-1', name: 'Módulo 1' }])).toBe(1)
    })

    it('un módulo en pausa no cuenta: 1 abierto + 1 en pausa se estima como 1 módulo', () => {
        const withPause = estimateWaitRange({ ahead: 4, counters: [openCounter, pausedCounter], recentTickets: normalHistory, now: NOW })
        const alone = estimateWaitRange({ ahead: 4, counters: [openCounter], recentTickets: normalHistory, now: NOW })

        expect(withPause.openCounters).toBe(1)
        expect(withPause.estimatedMinutes).toBe(alone.estimatedMinutes)
        expect(withPause.rangeText).toBe(alone.rangeText)
    })

    it('si todos los módulos están en pausa no inventa una espera', () => {
        const result = estimateWaitRange({ ahead: 4, counters: [pausedCounter, inactiveCounter], recentTickets: normalHistory, now: NOW })

        expect(result.status).toBe('NO_OPEN_COUNTERS')
        expect(result.openCounters).toBe(0)
        expect(result.estimatedMinutes).toBeNull()
        expect(result.minMinutes).toBeNull()
        expect(result.maxMinutes).toBeNull()
        expect(result.rangeText).toBe('Sin módulos abiertos por ahora')
    })
})

describe('estimateWaitRange · sin historial', () => {
    it('usa 5 minutos por persona, lo marca como estimación estándar y da un rango más amplio', () => {
        const result = estimateWaitRange({ ahead: 2, counters: [openCounter], recentTickets: [], now: NOW })

        // 5 min * 2 personas / 1 módulo = 10; sin historial el rango es de ±50 %
        expect(result.isDefault).toBe(true)
        expect(result.ticketsSampled).toBe(0)
        expect(result.averageDurationMinutes).toBe(5)
        expect(result.estimatedMinutes).toBe(10)
        expect(result.minMinutes).toBe(5)
        expect(result.maxMinutes).toBe(15)
        expect(result.rangeText).toBe('entre 5 y 15 minutos (aproximado)')
    })

    it('no falla con entradas vacías o raras', () => {
        expect(() => estimateWaitRange()).not.toThrow()
        expect(estimateWaitRange().status).toBe('NO_OPEN_COUNTERS')
        expect(() => estimateWaitRange({ ahead: 'abc', counters: [openCounter], recentTickets: null })).not.toThrow()
        expect(estimateWaitRange({ ahead: -3, counters: [openCounter] }).status).toBe('NO_WAIT')
    })
})