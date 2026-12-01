import * as service from './stats.service.js'

export async function getTodayStats(req, res) {
    const data = await service.getTodayStats(req.validated.query)

    return res.status(200).json({
        success: true,
        data,
        meta: {
            requestId: req.id
        }
    })
}
