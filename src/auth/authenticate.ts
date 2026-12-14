import { ApiError } from './api-error';
import type { LoginInput, AuthDependencies, InternalUser } from './types';
export async function authenticate(input: LoginInput, deps: AuthDependencies): Promise<InternalUser> {
    const user = await deps.users.findByEmail(input.email);
    // Перевірка вже реалізована; dummy hash прибирає очевидний пропуск verify.
    const passwordOk = await deps.verifyPassword(input.password, user?.passwordHash ?? deps.dummyHash);
    if (!user || !passwordOk)
        throw new ApiError(401, 'INVALID_CREDENTIALS');
    return user;
}
