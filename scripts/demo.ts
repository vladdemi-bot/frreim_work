import { config } from '../src/config';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../src/auth/dependencies';

async function main() {
    const base = (process.env.API_URL ?? `http://127.0.0.1:${config.PORT}`) + '/api/v1';
    async function call(path: string, options: RequestInit = {}) {
        const response = await fetch(base + path, options);
        const body = await response.json();
        const printable = path === '/auth/login' && response.ok
            ? { ...body, accessToken: '<JWT>' }
            : body;
        console.log(options.method ?? 'GET', path, 'HTTP', response.status, JSON.stringify(printable));
        if (!response.ok) throw new Error('Request failed');
        return body;
    }
    const json = { 'Content-Type': 'application/json' };
    const { accessToken } = await call('/auth/login', {
        method: 'POST', headers: json,
        body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    });
    await call('/projects/1/summary');
    await call('/projects/1/summary');
    await call('/projects/1/tasks', {
        method: 'POST', headers: { ...json, Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ title: 'Перевірити інвалідацію кешу' }),
    });
    await call('/projects/1/summary');
    await call('/debug/projects/1');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
