// Готовий GET helper. Студент задає timeoutMs і перевіряє предметну схему окремо.
import { ApiError } from './api-error';
export type RequestJson = (url: URL, options: {
    timeoutMs: number;
}) => Promise<unknown>;
const MAX_BODY_BYTES = 16 * 1024;
async function readJsonLimited(response: Response): Promise<unknown> {
    const reader = response.body?.getReader();
    if (!reader)
        throw new ApiError(502, 'UPSTREAM_BAD_RESPONSE');
    const chunks: Buffer[] = [];
    let total = 0;
    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done)
                break;
            total += value.byteLength;
            if (total > MAX_BODY_BYTES) {
                await reader.cancel();
                throw new ApiError(502, 'UPSTREAM_BAD_RESPONSE');
            }
            chunks.push(Buffer.from(value));
        }
    }
    finally {
        reader.releaseLock();
    }
    try {
        return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
    }
    catch {
        throw new ApiError(502, 'UPSTREAM_BAD_RESPONSE');
    }
}
export const requestJson: RequestJson = async (url, { timeoutMs }) => {
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 10000)
        throw new RangeError('Invalid timeoutMs');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    timer.unref();
    let response: Response | undefined;
    try {
        response = await fetch(url, { method: 'GET', signal: controller.signal, redirect: 'error', headers: { Accept: 'application/json' } });
        if (!response.ok)
            throw new ApiError(502, 'UPSTREAM_BAD_RESPONSE');
        const mediaType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
        if (mediaType !== 'application/json' && !mediaType?.endsWith('+json'))
            throw new ApiError(502, 'UPSTREAM_BAD_RESPONSE');
        return await readJsonLimited(response);
    }
    catch (error) {
        if (error instanceof ApiError)
            throw error;
        if (controller.signal.aborted)
            throw new ApiError(504, 'UPSTREAM_TIMEOUT');
        throw new ApiError(502, 'UPSTREAM_UNAVAILABLE');
    }
    finally {
        clearTimeout(timer);
        if (response?.body && !response.bodyUsed)
            await response.body.cancel().catch(() => { });
    }
};
