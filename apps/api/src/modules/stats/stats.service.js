import { AppError } from '../../shared/errors/app-errors.js'
import { findAll as findCounters } from '../counters/counter.repository.js'
import { findAll as findServices } from '../services/service.repository.js'
import { DEFAULT_ORG_ID } from '../services/service.service.js'
import { buildDayKey } from '../tickets/tickets.utils.js'
import { listUsers } from '../users/user.repository.js'
import * as repository from './stats.repository.js'
import { buildTodayStats } from './stats.utils.js'

async function enrichMissingOperators(tickets) {
    const missingIds = tickets
        .filter((ticket) => !ticket.operatorId && (ticket.status === 'DONE' || ticket.status === 'CANCELLED'))
        .map((ticket) => ticket.id)

    if (missingIds.length === 0) {
        return tickets
    }

    const operatorIdsByTicket = await repository.findOperatorIdsByTicketIds(missingIds)
    return tickets.map((ticket) => (
        ticket.operatorId
            ? ticket
            : { ...ticket, operatorId: operatorIdsByTicket[ticket.id] ?? null }
    ))
}

export async function getTodayStats({ serviceId } = {}) {
    const date = buildDayKey()

    const [rawTickets, services, counters, users] = await Promise.all([
        repository.findTicketsByDay({ date, serviceId }),
        findServices({ orgId: DEFAULT_ORG_ID }),
        findCounters({ orgId: DEFAULT_ORG_ID }),
        listUsers()
    ])

    let serviceName = null
    if (serviceId) {
        const service = services.find((item) => item.id === serviceId)
        if (!service) {
            throw new AppError({
                statusCode: 404,
                code: 'SERVICE_NOT_FOUND',
                message: 'Servicio no encontrado'
            })
        }
        serviceName = service.name
    }

    const tickets = await enrichMissingOperators(rawTickets)

    const relevantCounters = serviceId
        ? counters.filter((counter) => Array.isArray(counter.serviceIds) && counter.serviceIds.includes(serviceId))
        : counters

    return buildTodayStats({
        date,
        serviceId: serviceId ?? null,
        serviceName,
        tickets,
        counterNames: Object.fromEntries(counters.map((counter) => [counter.id, counter.name])),
        counterIds: relevantCounters.filter((counter) => counter.active).map((counter) => counter.id),
        operatorNames: Object.fromEntries(users.map((user) => [user.id, user.name]))
    })
}
