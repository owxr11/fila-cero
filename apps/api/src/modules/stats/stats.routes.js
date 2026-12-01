import { Router } from 'express'
import { asyncHandler } from '../../shared/middleware/async-handler.js'
import { authenticate } from '../../shared/middleware/authenticate.middleware.js'
import { authorize } from '../../shared/middleware/authorize.middleware.js'
import { validate } from '../../shared/middleware/validate.middleware.js'
import * as controller from './stats.controller.js'
import * as schema from './stats.schema.js'

const router = Router()

router.get('/today',
    authenticate,
    authorize('stats:read'),
    validate(schema.todayStatsSchema),
    asyncHandler(controller.getTodayStats)
)

export default router
