import {
    attentionMinutes,
    averageAttentionMinutes,
    minutesBetween,
    toMillis
} from '../history/history.utils.js'

export const DEFAULT_TIMEZONE = 'America/Mexico_City'
export const NO_COUNTER_ID = 'SIN_MODULO'
export const NO_OPERATOR_ID = 'SIN_OPERADOR'

export {
    attentionMinutes,
    averageAttentionMinutes,
    minutesBetween
}


export function roundOneDecimal(value) {
    return Math.round(value * 10) / 10
}


export function averageNumbers(values) {
    const valid = values.filter((value) => typeof value === 'number' && Number.isFinite(value))

    if (valid.length === 0) {
        return null
    }

    const total = valid.reduce((sum, value) => sum + value, 0)
    return roundOneDecimal(total / valid.length)
}


export function waitMinutes(ticket) {
    if (!ticket) {
        return null
    }

    return minutesBetween(ticket.createdAt, ticket.calledAt)
}


export function averageWaitMinutes(tickets) {
    return averageNumbers(tickets.map(waitMinutes))
}


export function extractHourInTimezone(value, timeZone = DEFAULT_TIMEZONE) {
    const millis = toMillis(value)
    if (millis === null) {
        return null
    }

    const formatted = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour: '2-digit',
        hourCycle: 'h23'
    }).format(new Date(millis))

    const hour = Number.parseInt(formatted, 10)
    if (!Number.isInteger(hour)) {
        return null
    }

    return hour === 24 ? 0 : hour
}


export function formatHourLabel(hour) {
    return `${String(hour).padStart(2, '0')}:00`
}


export function buildTicketsByHour(tickets, timeZone = DEFAULT_TIMEZONE) {
    const hours = Array.from({ length: 24 }, (_, hour) => ({
        hour,
        label: formatHourLabel(hour),
        issued: 0,
        attended: 0,
        cancelled: 0
    }))

    for (const ticket of tickets) {
        const createdHour = extractHourInTimezone(ticket.createdAt, timeZone)
        if (createdHour !== null) {
            hours[createdHour].issued += 1
        }

        if (ticket.status === 'DONE') {
            const doneHour = extractHourInTimezone(ticket.finishedAt ?? ticket.createdAt, timeZone)
            if (doneHour !== null) {
                hours[doneHour].attended += 1
            }
        } else if (ticket.status === 'CANCELLED') {
            const cancelledHour = extractHourInTimezone(ticket.cancelledAt ?? ticket.createdAt, timeZone)
            if (cancelledHour !== null) {
                hours[cancelledHour].cancelled += 1
            }
        }
    }

    return hours
}

/**
 * Obtiene la hora con mayor emisión de tickets o null si no hay tickets emitidos.
 */
export function findPeakHour(byHour) {
    let peak = null

    for (const bucket of byHour) {
        if (bucket.issued > 0 && (peak === null || bucket.issued > peak.issued)) {
            peak = bucket
        }
    }

    return peak
        ? { hour: peak.hour, label: peak.label, issued: peak.issued }
        : null
}

function buildGroupStats(tickets, {
    getKey,
    unassignedKey,
    idField,
    nameField,
    namesById = {},
    includeIds = [],
    unassignedName,
    fallbackName
}) {
    const groups = new Map(includeIds.map((id) => [id, []]))

    for (const ticket of tickets) {
        const key = getKey(ticket) ?? unassignedKey

        if (!groups.has(key)) {
            groups.set(key, [])
        }

        groups.get(key).push(ticket)
    }

    const rows = [...groups.entries()]
        .filter(([key, items]) => key !== unassignedKey
            || items.some((ticket) => ticket.status === 'DONE' || ticket.status === 'CANCELLED'))
        .map(([key, items]) => ({
            [idField]: key === unassignedKey ? null : key,
            [nameField]: key === unassignedKey
                ? unassignedName
                : namesById[key] ?? fallbackName,
            attended: items.filter((ticket) => ticket.status === 'DONE').length,
            cancelled: items.filter((ticket) => ticket.status === 'CANCELLED').length,
            averageWaitMinutes: averageWaitMinutes(items),
            averageAttentionMinutes: averageAttentionMinutes(items)
        }))

    rows.sort((a, b) => {
        if (a[idField] === null) return 1
        if (b[idField] === null) return -1
        return a[nameField].localeCompare(b[nameField], 'es', { numeric: true })
    })

    return rows
}

/**
 * Calcula los conteos y promedios de espera y atención agrupados por módulo.
 */
export function buildCounterStats(tickets, counterNames = {}, counterIds = []) {
    return buildGroupStats(tickets, {
        getKey: (ticket) => ticket.counterId,
        unassignedKey: NO_COUNTER_ID,
        idField: 'counterId',
        nameField: 'counterName',
        namesById: counterNames,
        includeIds: counterIds,
        unassignedName: 'Sin módulo asignado',
        fallbackName: 'Módulo eliminado'
    })
}

/**
 * Calcula los conteos y promedios de espera y atención agrupados por operador.
 */
export function buildOperatorStats(tickets, operatorNames = {}, operatorIds = []) {
    return buildGroupStats(tickets, {
        getKey: (ticket) => ticket.operatorId,
        unassignedKey: NO_OPERATOR_ID,
        idField: 'operatorId',
        nameField: 'operatorName',
        namesById: operatorNames,
        includeIds: operatorIds,
        unassignedName: 'Sin operador asignado',
        fallbackName: 'Operador eliminado'
    })
}

/**
 * Construye todos los indicadores diarios de atención a partir de datos en memoria.
 */
export function buildTodayStats({
    date,
    serviceId = null,
    serviceName = null,
    tickets = [],
    counterNames = {},
    counterIds = [],
    operatorNames = {},
    operatorIds = [],
    timeZone = DEFAULT_TIMEZONE
}) {
    const byHour = buildTicketsByHour(tickets, timeZone)

    return {
        date,
        serviceId,
        serviceName,
        totals: {
            issued: tickets.length,
            attended: tickets.filter((ticket) => ticket.status === 'DONE').length,
            cancelled: tickets.filter((ticket) => ticket.status === 'CANCELLED').length,
            waiting: tickets.filter((ticket) => ticket.status === 'WAITING').length,
            inProgress: tickets.filter((ticket) => ticket.status === 'CALLED' || ticket.status === 'IN_SERVICE').length,
            averageWaitMinutes: averageWaitMinutes(tickets),
            averageAttentionMinutes: averageAttentionMinutes(tickets)
        },
        byCounter: buildCounterStats(tickets, counterNames, counterIds),
        byOperator: buildOperatorStats(tickets, operatorNames, operatorIds),
        byHour,
        peakHour: findPeakHour(byHour)
    }
}
