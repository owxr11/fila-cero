const DEFAULT_MINUTES_PER_PERSON = 5
const MAX_HISTORY_SAMPLES = 10


function toDate(value) {
    if (!value) return null
    if (typeof value.toDate === 'function') return value.toDate()
    if (value instanceof Date) return isNaN(value.getTime()) ? null : value
    if (typeof value.seconds === 'number') return new Date(value.seconds * 1000)
    if (typeof value === 'string' || typeof value === 'number') {
        const d = new Date(value)
        return isNaN(d.getTime()) ? null : d
    }
    return null
}


export function extractDurationInMinutes(ticket) {
    if (typeof ticket === 'number') {
        return ticket >= 0 ? ticket : null
    }

    if (!ticket || typeof ticket !== 'object') {
        return null
    }

    if (typeof ticket.durationMinutes === 'number') {
        return ticket.durationMinutes >= 0 ? ticket.durationMinutes : null
    }

    if (typeof ticket.duration === 'number') {
        if (ticket.duration < 0) return null
        return ticket.duration > 30 ? ticket.duration / 60 : ticket.duration
    }

    if (typeof ticket.durationSeconds === 'number') {
        return ticket.durationSeconds >= 0 ? ticket.durationSeconds / 60 : null
    }

    const end = toDate(ticket.finishedAt)
    const start = toDate(ticket.startedAt) || toDate(ticket.calledAt) || toDate(ticket.createdAt)

    if (end && start) {
        const diffMs = end.getTime() - start.getTime()
        if (diffMs >= 0) {
            return diffMs / (1000 * 60)
        }
    }

    return null
}

export function estimateWaitTime(aheadOrOptions = 0, activeCountersParam = 1, recentTicketsParam = []) {
    let ahead
    let activeCounters
    let recentTickets

    if (typeof aheadOrOptions === 'object' && aheadOrOptions !== null && !Array.isArray(aheadOrOptions)) {
        ahead = aheadOrOptions.ahead ?? aheadOrOptions.peopleAhead ?? 0
        activeCounters = aheadOrOptions.activeCounters ?? aheadOrOptions.activeCountersCount ?? 1
        recentTickets = aheadOrOptions.recentTickets ?? aheadOrOptions.history ?? aheadOrOptions.durations ?? []
    } else {
        ahead = aheadOrOptions ?? 0
        activeCounters = activeCountersParam ?? 1
        recentTickets = recentTicketsParam ?? []
    }

    const safeAhead = Math.max(0, Number(ahead) || 0)
    const safeCounters = Math.max(1, Number(activeCounters) || 1)

    const validDurations = []
    if (Array.isArray(recentTickets)) {
        for (const item of recentTickets) {
            const duration = extractDurationInMinutes(item)
            if (duration !== null && !isNaN(duration)) {
                validDurations.push(duration)
                if (validDurations.length === MAX_HISTORY_SAMPLES) {
                    break
                }
            }
        }
    }

    const hasHistory = validDurations.length > 0
    const ticketsSampled = validDurations.length
    const isDefault = !hasHistory

    const averageDurationMinutes = hasHistory
        ? validDurations.reduce((sum, d) => sum + d, 0) / validDurations.length
        : DEFAULT_MINUTES_PER_PERSON

    let estimatedMinutes = 0
    if (safeAhead > 0) {
        const rawMinutes = (averageDurationMinutes * safeAhead) / safeCounters
        estimatedMinutes = Math.round(rawMinutes)
    }

    return {
        estimatedMinutes,
        isDefault,
        ticketsSampled,
        // Alias de compatibilidad y conveniencia
        estimatedWaitTimeMinutes: estimatedMinutes,
        isDefaultEstimate: isDefault,
        ticketsUsed: ticketsSampled,
        averageDurationMinutes
    }
}

// Alias para compatibilidad de nombres
export const calculateEstimatedWaitTime = estimateWaitTime


// Reglas del estimador final (se usan en pruebas y en docs/estimador.md)
export const ESTIMATOR_RULES = Object.freeze({
    recentWindowMinutes: 120,   // solo atenciones terminadas en las últimas 2 horas
    maxRecentTickets: 20,       // y como máximo las 20 más recientes
    minValidMinutes: 0.5,       // menos de 30 segundos se descarta
    maxValidMinutes: 60,        // más de 1 hora se descarta
    defaultMinutesPerPerson: DEFAULT_MINUTES_PER_PERSON,
    minSamplesForNarrowRange: 5,
    narrowSpread: 0.25,         // rango de ±25 % con 5 o más atenciones
    wideSpread: 0.4,            // rango de ±40 % con 1 a 4 atenciones
    defaultSpread: 0.5,         // rango de ±50 % sin historial
    roundStepMinutes: 5         // los extremos del rango se redondean de 5 en 5
})

// Un módulo está abierto si está activo y no está en pausa.
// Si el dato no viene (undefined) se considera abierto: así funcionan los tickets y módulos antiguos.
export function countOpenCounters(counters) {
    if (!Array.isArray(counters)) {
        return 0
    }

    return counters.filter((counter) => counter?.active !== false && counter?.open !== false).length
}

function roundToStep(minutes, step) {
    return Math.round(minutes / step) * step
}

function buildRangeText(minMinutes, maxMinutes) {
    if (minMinutes === 0) {
        return `menos de ${maxMinutes} minutos (aproximado)`
    }

    return `entre ${minMinutes} y ${maxMinutes} minutos (aproximado)`
}

// estimateWaitRange({ ahead: 3, counters: [{ active: true, open: true }], recentTickets: [...] })
// -> { status: 'OK', minMinutes: 10, maxMinutes: 15, rangeText: 'entre 10 y 15 minutos (aproximado)', ... }
//
// status:
//   'OK'                -> hay un rango calculado
//   'NO_WAIT'           -> no hay nadie delante (0 minutos)
//   'NO_OPEN_COUNTERS'  -> ningún módulo abierto atiende el servicio: no se puede estimar
export function estimateWaitRange({ ahead = 0, counters = [], recentTickets = [], now = new Date() } = {}) {
    const rules = ESTIMATOR_RULES
    const safeAhead = Math.max(0, Number(ahead) || 0)
    const openCounters = countOpenCounters(counters)
    const nowMs = now.getTime()
    const oldestAllowedMs = nowMs - rules.recentWindowMinutes * 60 * 1000

    // 1) Solo atenciones recientes: dentro de la ventana de tiempo y, como máximo, las más recientes
    const candidates = []
    let discardedOld = 0

    for (const item of Array.isArray(recentTickets) ? recentTickets : []) {
        const finishedAt = typeof item === 'object' && item !== null ? toDate(item.finishedAt) : null

        // Sin hora de término no se puede saber si es reciente: se conserva
        if (finishedAt && finishedAt.getTime() < oldestAllowedMs) {
            discardedOld++
            continue
        }

        candidates.push({ item, finishedAtMs: finishedAt ? finishedAt.getTime() : null })
    }

    candidates.sort((a, b) => (b.finishedAtMs ?? -Infinity) - (a.finishedAtMs ?? -Infinity))

    // 2) Descartar valores extremos (por ejemplo 1 segundo o 2 horas)
    const durations = []
    let discardedExtreme = 0

    for (const { item } of candidates.slice(0, rules.maxRecentTickets)) {
        // Se ignora createdAt: la duración es de la atención, no incluye la espera en la fila
        const minutes = typeof item === 'object' && item !== null
            ? extractDurationInMinutes({ ...item, createdAt: undefined })
            : extractDurationInMinutes(item)

        if (minutes === null || Number.isNaN(minutes)) {
            continue
        }

        if (minutes < rules.minValidMinutes || minutes > rules.maxValidMinutes) {
            discardedExtreme++
            continue
        }

        durations.push(minutes)
    }

    const ticketsSampled = durations.length
    const isDefault = ticketsSampled === 0
    const averageDurationMinutes = isDefault
        ? rules.defaultMinutesPerPerson
        : durations.reduce((sum, minutes) => sum + minutes, 0) / ticketsSampled

    const base = {
        isDefault,
        ticketsSampled,
        discardedOld,
        discardedExtreme,
        averageDurationMinutes,
        openCounters
    }

    // 3) Solo cuentan los módulos abiertos
    if (openCounters === 0) {
        return {
            ...base,
            status: 'NO_OPEN_COUNTERS',
            estimatedMinutes: null,
            minMinutes: null,
            maxMinutes: null,
            rangeText: 'Sin módulos abiertos por ahora'
        }
    }

    if (safeAhead === 0) {
        return {
            ...base,
            status: 'NO_WAIT',
            estimatedMinutes: 0,
            minMinutes: 0,
            maxMinutes: 0,
            rangeText: 'Sin espera'
        }
    }

    // 4) Un rango en lugar de un número exacto
    const center = (averageDurationMinutes * safeAhead) / openCounters
    let spread = rules.defaultSpread

    if (!isDefault) {
        spread = ticketsSampled >= rules.minSamplesForNarrowRange ? rules.narrowSpread : rules.wideSpread
    }

    let minMinutes = Math.max(0, roundToStep(center * (1 - spread), rules.roundStepMinutes))
    let maxMinutes = roundToStep(center * (1 + spread), rules.roundStepMinutes)

    if (maxMinutes <= minMinutes) {
        maxMinutes = minMinutes + rules.roundStepMinutes
    }

    // Si el rango termina en 5 minutos o menos, se muestra como "menos de 5 minutos"
    if (maxMinutes <= rules.roundStepMinutes) {
        minMinutes = 0
    }

    return {
        ...base,
        status: 'OK',
        estimatedMinutes: Math.round(center),
        minMinutes,
        maxMinutes,
        rangeText: buildRangeText(minMinutes, maxMinutes)
    }
}