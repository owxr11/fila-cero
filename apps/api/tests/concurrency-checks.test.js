import { describe, expect, it } from 'vitest'
import { areConsecutive, checkEvents, countBy, findDuplicates, ticketsCalledTwice } from '../scripts/lib/checks.js'

describe('verificaciones de la prueba de concurrencia', () => {
    it('detecta números repetidos', () => {
        expect(findDuplicates([1, 2, 3])).toEqual([])
        expect(findDuplicates([1, 2, 2, 3, 3, 3])).toEqual([2, 3])
    })

    it('revisa que los números sean consecutivos sin importar el orden', () => {
        expect(areConsecutive([3, 1, 2])).toBe(true)
        expect(areConsecutive([1, 2, 4])).toBe(false)
        expect(areConsecutive([1, 1, 2])).toBe(false)
        expect(areConsecutive([])).toBe(false)
    })

    it('detecta un ticket entregado a dos módulos', () => {
        const calls = [
            { ticketId: 't1', counterId: 'm1' },
            { ticketId: 't2', counterId: 'm2' },
            { ticketId: 't1', counterId: 'm2' }
        ]

        expect(ticketsCalledTwice(calls)).toEqual([{ ticketId: 't1', counters: ['m1', 'm2'] }])
        expect(ticketsCalledTwice(calls.slice(0, 2))).toEqual([])
    })

    it('exige exactamente un evento de cada tipo por ticket', () => {
        const events = [
            { ticketId: 't1', type: 'CREATED' },
            { ticketId: 't1', type: 'CALLED' },
            { ticketId: 't2', type: 'CREATED' },
            { ticketId: 't2', type: 'CALLED' },
            { ticketId: 't2', type: 'CALLED' }
        ]

        expect(checkEvents(['t1'], events, ['CREATED', 'CALLED'])).toEqual([])
        expect(checkEvents(['t1', 't2', 't3'], events, ['CREATED', 'CALLED'])).toEqual([
            { ticketId: 't2', type: 'CALLED', count: 2 },
            { ticketId: 't3', type: 'CREATED', count: 0 },
            { ticketId: 't3', type: 'CALLED', count: 0 }
        ])
    })

    it('cuenta tickets por módulo', () => {
        expect(countBy([{ c: 'm1' }, { c: 'm2' }, { c: 'm1' }], (item) => item.c)).toEqual({ m1: 2, m2: 1 })
    })
})
