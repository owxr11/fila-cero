import { z } from 'zod'

export const todayStatsSchema = z.object({
    query: z.object({
        serviceId: z
            .string({ error: 'El serviceId debe ser texto' })
            .trim()
            .min(1, 'El serviceId no puede estar vacío')
            .regex(/^[a-zA-Z0-9_-]+$/, 'El serviceId contiene caracteres inválidos')
            .optional()
    })
})
