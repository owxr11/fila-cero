// Funciones puras
const TZ = 'America/Mexico_City'

// Estados en lo que un ticket cuenta como "activo" para evitar duplicados
export const ACTIVE_TICKET_STATUSES = ['WAITING', 'CALLED', 'IN_SERVICE']

// Devuelve 'AAAA-MM-DD' en zona horaria de México
export function buildDayKey(date = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: TZ,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(date)
}

// formatTicketCode('A', 1) -> 'A-001'
export function formatTicketCode(prefix, number) {
    return `${prefix}-${String(number).padStart(3, 0)}`
}

export function visitorCancelError(ticket, clientId) {
    if (!ticket) {
        return 'TICKET_NOT_FOUND'
    }

    if (!ticket.clientId || ticket.clientId !== clientId) {
        return 'TICKET_NOT_OWNED'
    }

    if (ticket.status !== 'WAITING') {
        return 'TICKET_NOT_CANCELLABLE'
    }

    return null
}
