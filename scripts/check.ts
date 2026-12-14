import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { createApp } from '../src/app';
import { makeEventsRepository } from '../src/events.repository';
import { makeFakeProvider } from '../src/fake-provider';
import type { ProviderMode } from '../src/fake-provider';
import { makeWeatherClient } from '../src/weather.client';
import { ApiError } from '../src/api-error';
import { requestJson } from '../src/http-client';
async function close(server: Server | undefined) {
    if (!server)
        return;
    await new Promise<void>((resolve, reject) => { server.close(error => error ? reject(error) : resolve()); server.closeAllConnections(); });
}
function address(server: Server) { const a = server.address(); if (!a || typeof a === 'string')
    throw new Error('No port'); return `http://127.0.0.1:${a.port}`; }
async function main() {
    // Verify the actual adapter boundary: request URL, exact timeout, schema and DTO.
    let calls = 0;
    const raw = { temperature: 18, providerTrace: 'not-public' };
    const client = makeWeatherClient({ baseUrl: new URL('http://127.0.0.1:4014') }, async (url, options) => {
        calls++;
        assert.equal(url.pathname, '/weather');
        assert.equal(url.searchParams.get('eventId'), '2');
        assert.equal(options.timeoutMs, 1000);
        return raw;
    });
    assert.deepEqual(await client.getForEvent(2), { temperature: 18 });
    assert.equal(calls, 1);
    assert.deepEqual(raw, { temperature: 18, providerTrace: 'not-public' });
    for (const value of [{ temperature: '18' }, { temperature: null }, {}, null, [], { temperature: NaN }, { temperature: Infinity }, { temperature: -101 }, { temperature: 71 }]) {
        const invalid = makeWeatherClient({ baseUrl: new URL('http://127.0.0.1:4014') }, async () => value);
        await assert.rejects(invalid.getForEvent(1), (e: unknown) => e instanceof ApiError && e.status === 502 && e.code === 'UPSTREAM_BAD_RESPONSE', 'Validate unknown data with ready schema');
    }
    for (const error of [new ApiError(504, 'UPSTREAM_TIMEOUT'), new ApiError(502, 'UPSTREAM_UNAVAILABLE')]) {
        const failed = makeWeatherClient({ baseUrl: new URL('http://127.0.0.1:4014') }, async () => { throw error; });
        await assert.rejects(failed.getForEvent(1), (e: unknown) => e === error, 'Do not mask transport errors');
    }
    console.log('PASS: one GET boundary; eventId; exact 1000ms; schema rejects invalid data; only temperature returned');
    let api: Server | undefined, providerServer: Server | undefined;
    try {
        const provider = makeFakeProvider();
        providerServer = provider.app.listen(0, '127.0.0.1');
        await once(providerServer, 'listening');
        const providerUrl = address(providerServer), weather = makeWeatherClient({ baseUrl: new URL(providerUrl) });
        const deps = { events: makeEventsRepository(), weather };
        api = createApp(deps).listen(0, '127.0.0.1');
        await once(api, 'listening');
        const base = address(api);
        async function get(path = '/events/1/weather') {
            const response = await fetch(base + path);
            return { status: response.status, body: await response.json(), cache: response.headers.get('cache-control') };
        }
        const health = await get('/health');
        assert.equal(health.status, 200);
        const success = await get();
        assert.equal(success.status, 200);
        assert.deepEqual(success.body, { temperature: 18 });
        assert.equal(success.cache, 'no-store');
        assert.equal(provider.stats().requests, 1);
        const invalid = await fetch(providerUrl + '/_demo/mode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'invalid' }) });
        assert.equal(invalid.status, 200);
        assert.deepEqual((await get()).body, { code: 'UPSTREAM_BAD_RESPONSE' });
        const modes: ProviderMode[] = ['invalid', 'error', 'bad-json', 'large', 'redirect'];
        for (const mode of modes) {
            provider.setMode(mode);
            const before = provider.stats().requests;
            const response = await get();
            assert.equal(response.status, 502, mode);
            assert.ok(['UPSTREAM_BAD_RESPONSE', 'UPSTREAM_UNAVAILABLE'].includes(response.body.code));
            assert.equal(provider.stats().requests - before, 1, 'No hidden retry');
            assert.equal(JSON.stringify(response.body).includes('privateDebug'), false);
        }
        console.log('PASS: success 200; invalid/HTTP error/bad JSON/oversized body/redirect -> 502; no retry or provider-body leak');
        for (const mode of ['slow', 'body-slow'] as const) {
            provider.setMode(mode);
            const before = provider.stats().requests, start = performance.now();
            const response = await get();
            const elapsed = performance.now() - start;
            assert.equal(response.status, 504, mode);
            assert.deepEqual(response.body, { code: 'UPSTREAM_TIMEOUT' });
            assert.ok(elapsed >= 700 && elapsed < 2500, `Timeout budget failed: ${Math.round(elapsed)}ms`);
            assert.equal(provider.stats().requests - before, 1);
        }
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.ok(provider.stats().aborted >= 2, 'Provider should observe cancelled slow requests');
        provider.setMode('success');
        assert.equal((await get()).status, 200, 'Success after timeout must recover');
        const before = provider.stats().requests;
        assert.equal((await get('/events/999/weather')).status, 404);
        assert.equal((await get('/events/abc/weather')).status, 400);
        assert.equal((await get('/events/0/weather')).status, 400);
        assert.equal(provider.stats().requests, before, 'Do not call provider for missing/invalid event');
        const original = deps.weather.getForEvent;
        deps.weather.getForEvent = async () => { throw new TypeError('private application bug'); };
        const bug = await get();
        assert.equal(bug.status, 500);
        assert.deepEqual(bug.body, { code: 'INTERNAL_ERROR' });
        deps.weather.getForEvent = original;
        console.log('PASS: slow headers/body -> 504 with cancellation; recovery; invalid/missing event makes no external request; own bug remains 500');
        const offlineUrl = new URL('/weather', providerUrl);
        await close(providerServer);
        providerServer = undefined;
        await assert.rejects(requestJson(offlineUrl, { timeoutMs: 1000 }), (e: unknown) => e instanceof ApiError && e.status === 502 && e.code === 'UPSTREAM_UNAVAILABLE');
        assert.equal((await get()).status, 502);
        console.log('PASS: offline provider -> 502 UPSTREAM_UNAVAILABLE');
    }
    finally {
        await close(api);
        await close(providerServer);
    }
}
main().catch(error => { console.error(error instanceof Error ? error.message : 'Check failed'); process.exitCode = 1; });
