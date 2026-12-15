import 'reflect-metadata';
import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { config } from '../src/config';
import { AuthService } from '../src/auth/auth.service';

test('auth flow against PostgreSQL', { skip: !process.env.DATABASE_URL_TEST }, async (t) => {
  // Explicit test DB only. Unique user, no truncate or database-wide cleanup.
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  process.env.JWT_SECRET = randomBytes(48).toString('base64url');
  const app = await createApp(); await app.listen(0, '127.0.0.1');
  const db = app.get(PrismaService);
  const url = await app.getUrl();
  const email = `test-${randomBytes(8).toString('hex')}@example.com`;
  const password = 'A long student test passphrase';
  const call = async (path: string, body?: unknown, cookie?: string, access?: string) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' };
    if (cookie) headers.Cookie = cookie;
    if (access) headers.Authorization = `Bearer ${access}`;
    return fetch(`${url}/api/auth/${path}`, { method: body === undefined ? 'GET' : 'POST', headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  };
  const cookieOf = (res: Response) => res.headers.get('set-cookie')!.split(';')[0];
  const login = async () => {
    const r = await call('login', { email, password }); assert.equal(r.status, 200);
    return { cookie: cookieOf(r), body: await r.json() as { accessToken: string } };
  };
  try {
    await t.test('register stores only hash and rejects short password', async () => {
      assert.equal((await call('register', { email, password: 'short' })).status, 400);
      const r = await call('register', { email, password }); assert.equal(r.status, 201);
      const body = await r.json(); assert.equal('passwordHash' in body, false);
      const user = await db.user.findUniqueOrThrow({ where: { email } });
      assert.match(user.passwordHash, /^\$argon2id\$/);
      assert.equal((await call('register', { email, password })).status, 409);
    });
    await t.test('invalid credentials and protected route return 401', async () => {
      assert.equal((await call('login', { email, password: 'wrong' })).status, 401);
      assert.equal((await call('login', { email: `missing-${randomBytes(4).toString('hex')}@example.com`, password })).status, 401);
      assert.equal((await call('login', { email, password, unexpected: true })).status, 400);
      assert.equal((await call('me')).status, 401);
      assert.equal((await call('me', undefined, undefined, 'broken')).status, 401);
    });
    await t.test('wrong issuer and audience are rejected', async () => {
      const r = await call('login', { email, password }); assert.equal(r.status, 200);
      const body = await r.json() as { accessToken: string };
      const c = config();
      const claims = app.get(JwtService).decode(body.accessToken);
      const badIssuer = await app.get(JwtService).signAsync(claims, {
        secret: c.secret, issuer: 'wrong-issuer', audience: c.audience, algorithm: 'HS256', expiresIn: 900,
      });
      const badAudience = await app.get(JwtService).signAsync(claims, {
        secret: c.secret, issuer: c.issuer, audience: 'wrong-audience', algorithm: 'HS256', expiresIn: 900,
      });
      assert.equal((await call('me', undefined, undefined, badIssuer)).status, 401);
      assert.equal((await call('me', undefined, undefined, badAudience)).status, 401);
    });
    await t.test('login cookie, me and expired JWT', async () => {
      const r = await call('login', { email, password }); assert.equal(r.status, 200);
      assert.match(r.headers.get('set-cookie')!, /HttpOnly/);
      assert.match(r.headers.get('set-cookie')!, /SameSite=Strict/);
      const body = await r.json() as { accessToken: string; refreshToken?: string };
      assert.equal(body.refreshToken, undefined);
      const me = await call('me', undefined, undefined, body.accessToken); assert.equal(me.status, 200);
      assert.equal((await me.json()).email, email);
      const claims = app.get(JwtService).decode(body.accessToken);
      const c = config();
      const expired = await app.get(JwtService).signAsync({ sub: claims.sub, sid: claims.sid, type: 'access' },
        { secret: c.secret, issuer: c.issuer, audience: c.audience, algorithm: 'HS256', expiresIn: -1 });
      assert.equal((await call('me', undefined, undefined, expired)).status, 401);
    });
    await t.test('sessions returns safe fields and marks current session', async () => {
      const a = await login();
      const r = await call('sessions', undefined, undefined, a.body.accessToken);
      assert.equal(r.status, 200);
      const sessions = await r.json() as Array<Record<string, unknown>>;
      assert.ok(sessions.length >= 1);
      assert.equal(sessions.every(session => !('tokenHash' in session)), true);
      assert.equal(sessions.some(session => session.current === true), true);
    });
    await t.test('rotation, replay revokes session and newest token', async () => {
      const first = await login();
      const rotated = await call('refresh', {}, first.cookie); assert.equal(rotated.status, 200);
      const next = cookieOf(rotated); assert.notEqual(next, first.cookie);
      assert.equal((await call('refresh', {}, first.cookie)).status, 401);
      assert.equal((await call('refresh', {}, next)).status, 401);
      assert.equal((await call('me', undefined, undefined, first.body.accessToken)).status, 401);
    });
    await t.test('expired refresh returns 401', async () => {
      const first = await login();
      const claims = app.get(JwtService).decode(first.body.accessToken);
      await db.refreshToken.updateMany({ where: { sessionId: claims.sid }, data: { expiresAt: new Date(0) } });
      assert.equal((await call('refresh', {}, first.cookie)).status, 401);
    });
    await t.test('logout revokes current session but not another login', async () => {
      const a = await login(), b = await login();
      assert.equal((await call('logout', {}, a.cookie)).status, 204);
      assert.equal((await call('refresh', {}, a.cookie)).status, 401);
      assert.equal((await call('me', undefined, undefined, a.body.accessToken)).status, 401);
      assert.equal((await call('me', undefined, undefined, b.body.accessToken)).status, 200);
    });
    await t.test('parallel refresh consumes token only once', async () => {
      const a = await login();
      const results = await Promise.all([call('refresh', {}, a.cookie), call('refresh', {}, a.cookie)]);
      assert.deepEqual(results.map(r => r.status).sort(), [200, 401]);
      // Strict replay policy revokes the whole session after the losing request.
      assert.equal((await call('me', undefined, undefined, a.body.accessToken)).status, 401);
    });
    await t.test('expired sessions are deleted by cleanup', async () => {
      const a = await login();
      const claims = app.get(JwtService).decode(a.body.accessToken);
      await db.session.update({ where: { id: claims.sid }, data: { expiresAt: new Date(0) } });
      const result = await app.get(AuthService).cleanupExpiredSessions();
      assert.ok(result.deleted >= 1);
      assert.equal(await db.session.findUnique({ where: { id: claims.sid } }), null);
    });
    await t.test('CSRF header and origin are required/checked', async () => {
      assert.equal((await fetch(`${url}/api/auth/logout`, { method: 'POST' })).status, 403);
      const r = await fetch(`${url}/api/auth/logout`, { method: 'POST', headers: {
        'X-CSRF-Protection': '1', Origin: 'https://evil.example',
      } }); assert.equal(r.status, 403);
    });
  } finally {
    await db.user.deleteMany({ where: { email } });
    await app.close();
  }
});
