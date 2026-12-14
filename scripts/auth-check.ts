import assert from 'node:assert/strict';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../src/auth/dependencies';

export async function checkLogin(base: string): Promise<string> {
    const login = (email: string, password: string) => fetch(base + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
    });
    const success = await login(DEMO_EMAIL, DEMO_PASSWORD);
    assert.equal(success.status, 200);
    const response = await success.json();
    assert.deepEqual(response.user, { id: 2, name: 'Student Demo', email: DEMO_EMAIL });
    assert.equal(response.tokenType, 'Bearer');
    assert.equal(response.expiresIn, 900);
    assert.equal(typeof response.accessToken, 'string');

    for (const email of [DEMO_EMAIL, 'missing@example.com']) {
        const denied = await login(email, 'Wrong-Password-2026!');
        assert.equal(denied.status, 401);
        assert.deepEqual(await denied.json(), { code: 'INVALID_CREDENTIALS' });
    }
    console.log('PASS: login response and uniform credential errors');
    return response.accessToken;
}
