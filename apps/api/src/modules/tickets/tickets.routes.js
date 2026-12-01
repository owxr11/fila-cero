import { Router } from 'express'
import { validate } from '../../shared/middleware/validate.middleware.js'
import { asyncHandler } from '../../shared/middleware/async-handler.js'
import { cancelTicketSchema, createTicketSchema } from './tickets.schema.js'
import * as controller from './tickets.controller.js'

const ticketRoutes = Router()

ticketRoutes.post('/', validate(createTicketSchema), asyncHandler(controller.create))
ticketRoutes.post('/:id/cancel', validate(cancelTicketSchema), asyncHandler(controller.cancel))

export default ticketRoutes
