export function findDuplicates(values) {
    const seen = new Set()
    const duplicates = new Set()

    for (const value of values) {
        if (seen.has(value)) {
            duplicates.add(value)
        }
        seen.add(value)
    }

    return [...duplicates]
}

export function areConsecutive(numbers) {
    if (numbers.length === 0) {
        return false
    }

    const sorted = [...numbers].sort((a, b) => a - b)
    return sorted.every((number, index) => index === 0 || number === sorted[index - 1] + 1)
}

export function countBy(items, getKey) {
    const counts = {}

    for (const item of items) {
        const key = getKey(item)
        counts[key] = (counts[key] ?? 0) + 1
    }

    return counts
}

export function checkEvents(ticketIds, events, requiredTypes) {
    const problems = []

    for (const ticketId of ticketIds) {
        const counts = countBy(events.filter((event) => event.ticketId === ticketId), (event) => event.type)

        for (const type of requiredTypes) {
            const count = counts[type] ?? 0
            if (count !== 1) {
                problems.push({ ticketId, type, count })
            }
        }
    }

    return problems
}

export function ticketsCalledTwice(calls) {
    const counterByTicket = new Map()
    const repeated = []

    for (const { ticketId, counterId } of calls) {
        if (counterByTicket.has(ticketId)) {
            repeated.push({ ticketId, counters: [counterByTicket.get(ticketId), counterId] })
        } else {
            counterByTicket.set(ticketId, counterId)
        }
    }

    return repeated
}
