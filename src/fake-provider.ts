// Готовий локальний HTTP provider. _demo — тільки керування тренажером.
import express from 'express';
export const PROVIDER_MODES = ['success', 'slow', 'invalid', 'error', 'bad-json', 'body-slow', 'large', 'redirect'] as const;
export type ProviderMode = typeof PROVIDER_MODES[number];
export function makeFakeProvider() {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '1kb' }));
    let mode: ProviderMode = 'success', requests = 0, aborted = 0;
    const setMode = (next: ProviderMode) => { mode = next; };
    app.get('/health', (_req, res) => { res.json({ status: 'ok', mode }); });
    app.post('/_demo/mode', (req, res) => {
        if (!PROVIDER_MODES.includes(req.body?.mode)) {
            res.status(400).json({ code: 'INVALID_MODE' });
            return;
        }
        setMode(req.body.mode);
        res.json({ mode });
    });
    app.get('/weather', (_req, res) => {
        requests++;
        const current = mode;
        const data = { temperature: 18, providerTrace: 'demo-only' };
        if (current === 'invalid') {
            res.json({ temperature: 'warm' });
            return;
        }
        if (current === 'error') {
            res.status(503).json({ privateDebug: 'provider-internal-debug' });
            return;
        }
        if (current === 'bad-json') {
            res.type('application/json').send('{broken');
            return;
        }
        if (current === 'large') {
            res.json({ ...data, padding: 'x'.repeat(20000) });
            return;
        }
        if (current === 'redirect') {
            res.redirect(302, '/weather');
            return;
        }
        if (current === 'slow' || current === 'body-slow') {
            if (current === 'body-slow') {
                res.set('Content-Type', 'application/json');
                res.flushHeaders();
                res.write('{"temperature":');
            }
            const timer = setTimeout(() => { if (current === 'body-slow')
                res.end('18}');
            else
                res.json(data); }, 3000);
            res.on('close', () => { clearTimeout(timer); if (!res.writableEnded)
                aborted++; });
            return;
        }
        res.json(data);
    });
    return { app, setMode, stats: () => ({ mode, requests, aborted }) };
}
