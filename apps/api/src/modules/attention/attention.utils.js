// Cambios de estado permitidos: estado actual -> estados a los que puede pasar
export const ALLOWED_TRANSITIONS = Object.freeze({
    WAITING: ['CALLED', 'CANCELLED'],
    CALLED: ['IN_SERVICE', 'CANCELLED'],
    IN_SERVICE: ['DONE'],
    DONE: [],
    CANCELLED: []
})

// Estados en los que un ticket ocupa un módulo
export const ACTIVE_STATUSES = Object.freeze(['CALLED', 'IN_SERVICE'])

// Orden de los eventos cuando dos tienen la misma hora
export const EVENT_ORDER = Object.freeze({
    CREATED: 0,
    CALLED: 1,
    RECALLED: 2,
    STARTED: 3,
    FINISHED: 4,
    CANCELLED: 4
})

// canTransition('WAITING', 'CALLED') -> true
// canTransition('IN_SERVICE', 'CANCELLED') -> false
export function canTransition(from, to) {
    return Object.hasOwn(ALLOWED_TRANSITIONS, from) && ALLOWED_TRANSITIONS[from].includes(to)
}

// De los primeros tickets en espera de cada servicio, devuelve el de número más bajo.
// Si hay empate de número, gana el que aparece primero en la lista. Sin tickets devuelve null.
export function pickLowestNumber(tickets) {
    return tickets.reduce(
        (lowest, ticket) => (lowest === null || ticket.number < lowest.number ? ticket : lowest),
        null
    )
}

// Ordena los eventos de un ticket de más antiguo a más reciente.
// Si dos tienen la misma hora, manda el orden natural (creado, llamado, iniciado, terminado).
// Los eventos sin hora van al final.
export function buildTimeline(events) {
    const time = (event) => (event.at ? new Date(event.at).getTime() : Infinity)

    return [...events].sort((a, b) => {
        const diff = time(a) - time(b)

        if (diff !== 0 && !Number.isNaN(diff)) {
            return diff
        }

        return (EVENT_ORDER[a.type] ?? 99) - (EVENT_ORDER[b.type] ?? 99)
    })
}

// Minutos entre dos fechas ISO; null si falta alguna o el resultado es negativo
export function minutesBetween(start, end) {
    if (!start || !end) {
        return null
    }

    const difference = new Date(end).getTime() - new Date(start).getTime()

    return Number.isFinite(difference) && difference >= 0 ? difference / 60000 : null
}

export function roundOneDecimal(value) {
    return value === null ? null : Math.round(value * 10) / 10
}

// Promedio de atención (inicio -> fin) de una lista de tickets; null si ninguno tiene los dos datos
export function averageAttentionMinutes(tickets) {
    const durations = tickets
        .map((ticket) => minutesBetween(ticket.startedAt, ticket.finishedAt))
        .filter((value) => value !== null)

    if (durations.length === 0) {
        return null
    }

    return roundOneDecimal(durations.reduce((sum, value) => sum + value, 0) / durations.length)
}
