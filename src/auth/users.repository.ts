import type { InternalUser, UsersRepository } from './types';
import { ApiError } from './api-error';
// Навчальні fixtures в пам'яті. Перезапуск повертає початковий стан.
// У курсовому проєкті цей інтерфейс реалізує наявний Prisma-репозиторій.
export function makeUsersRepository(seed: InternalUser[]): UsersRepository {
    const rows = new Map(seed.map(u => [u.email, { ...u }]));
    let id = Math.max(0, ...seed.map(u => u.id)) + 1;
    return {
        async findByEmail(email) { const user = rows.get(email); return user ? { ...user } : null; },
        async create(input) {
            if (rows.has(input.email))
                throw new ApiError(409, 'EMAIL_UNAVAILABLE');
            const user = { ...input, id: id++ };
            rows.set(user.email, user);
            return { ...user };
        }
    };
}
