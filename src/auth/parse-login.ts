import { ApiError } from './api-error';
import type { LoginInput } from './types';
export function parseLoginInput(body: unknown): LoginInput {
    if (!body || typeof body !== 'object' || Array.isArray(body))
        throw new ApiError(400, 'INVALID_INPUT');
    const { email, password } = body as Record<string, unknown>;
    if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length === 0 || Buffer.byteLength(password, 'utf8') > 128)
        throw new ApiError(400, 'INVALID_INPUT');
    // Прийнята в цьому навчальному проєкті політика email; пароль НЕ trim/lowercase.
    return { email: email.trim().toLowerCase(), password };
}
