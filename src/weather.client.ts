import type { WeatherConfig } from './config';
import { requestJson as defaultRequestJson } from './http-client';
import type { RequestJson } from './http-client';
import { weatherSchema } from './weather.schema';
import type { Weather } from './weather.schema';
import { ApiError } from './api-error';
export interface WeatherClient {
    getForEvent(eventId: number): Promise<Weather>;
}
export function makeWeatherClient(config: WeatherConfig, requestJson: RequestJson = defaultRequestJson): WeatherClient {
    return {
        async getForEvent(eventId) {
            const url = new URL('/weather', config.baseUrl);
            url.searchParams.set('eventId', String(eventId));
            const raw = await requestJson(url, { timeoutMs: 1000 });
            const parsed = weatherSchema.safeParse(raw);
            if (!parsed.success)
                throw new ApiError(502, 'UPSTREAM_BAD_RESPONSE');
            return { temperature: parsed.data.temperature };
        }
    };
}
