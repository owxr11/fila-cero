import { z } from 'zod'

const idSchema = (name) => z
    .string({ error: `El parámetro ${name} es requerido` })
    .trim()
    .min(1, `El parámetro ${name} no puede estar vacío`)
    .regex(/^[a-zA-Z0-9_-]+$/, `El parámetro ${name} contiene caracteres inválidos`)

export const callNextSchema = z.object({
    body: z.object({
        counterId: idSchema('counterId')
    })
})

// counterId es opcional: indica desde qué módulo se hace el cambio (se guarda en serviceEvents)
export const ticketActionSchema = z.object({
    params: z.object({
        ticketId: idSchema('ticketId')
    }),
    body: z.object({
        counterId: idSchema('counterId').optional()
    })
})

// Igual que la anterior, más el motivo (solo NO_SHOW: la persona no se presentó)
export const cancelTicketSchema = z.object({
    params: z.object({
        ticketId: idSchema('ticketId')
    }),
    body: z.object({
        counterId: idSchema('counterId').optional(),
        reason: z.enum(['NO_SHOW'], { error: 'El motivo solo puede ser NO_SHOW' }).optional()
    })
})

export const getCounterTicketSchema = z.object({
    params: z.object({
        counterId: idSchema('counterId')
    })
})

export const setCounterOpenSchema = z.object({
    params: z.object({
        counterId: idSchema('counterId')
    }),
    body: z.object({
        open: z.boolean({ error: 'open debe ser verdadero o falso' })
    })
})

export const ticketEventsSchema = z.object({
    params: z.object({
        ticketId: idSchema('ticketId')
    })
})
