import { randomBytes } from 'node:crypto';
import { hashPassword, verifyPassword } from './password';
import { makeUsersRepository } from './users.repository';
import { makeTokenHelpers } from './tokens';
import type { AuthDependencies } from './types';
export const DEMO_EMAIL = 'student@example.com';
export const DEMO_PASSWORD = 'Demo-Password-2026!';
export async function makeDemoDependencies(secret: string): Promise<AuthDependencies> {
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const dummyHash = await hashPassword(randomBytes(32).toString('hex'));
    return { users: makeUsersRepository([{ id: 2, name: 'Student Demo', email: DEMO_EMAIL, passwordHash, internalNote: 'teacher-fixture-only' }]),
        dummyHash, hashPassword, verifyPassword, ...makeTokenHelpers(secret),
        logger: (event, requestId) => console.log(JSON.stringify({ event, requestId })) };
}
