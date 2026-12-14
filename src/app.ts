import express, { ErrorRequestHandler } from 'express';
import { ApiError } from './api-error';
import type { EventsRepository } from './events.repository';
import type { WeatherClient } from './weather.client';
export interface AppDependencies {
    events: EventsRepository;
    weather: WeatherClient;
}
export function createApp(deps: AppDependencies) {
    const app = express();
    app.disable('x-powered-by');
    app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
    app.get('/events/:id/weather', async (req, res, next) => {
        try {
            if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(Number(req.params.id)))
                throw new ApiError(400, 'INVALID_ID');
            const event = await deps.events.findById(Number(req.params.id));
            if (!event)
                throw new ApiError(404, 'EVENT_NOT_FOUND');
            const weather = await deps.weather.getForEvent(event.id);
            res.set('Cache-Control', 'no-store');
            res.json(weather);
        }
        catch (error) {
            next(error);
        }
    });
    app.use((_req, _res, next) => next(new ApiError(404, 'ROUTE_NOT_FOUND')));
    const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
        if (res.headersSent) {
            next(error);
            return;
        }
        res.set('Cache-Control', 'no-store');
        if (error instanceof ApiError) {
            res.status(error.status).json({ code: error.code });
            return;
        }
        // У цьому тренажері не друкуємо upstream body, локальні URL або stack у відповідь.
        res.status(500).json({ code: 'INTERNAL_ERROR' });
    };
    app.use(errorHandler);
    return app;
}
