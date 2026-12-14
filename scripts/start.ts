import { config } from 'dotenv';
import type { Server } from 'node:http';
import { createApp } from '../src/app';
import { makeFakeProvider } from '../src/fake-provider';
import { makeEventsRepository } from '../src/events.repository';
import { makeWeatherClient } from '../src/weather.client';
import { readConfig } from '../src/config';
config({ path: '.env.local' });
const servers: Server[] = [];
function listen(app: ReturnType<typeof createApp>, port: number): Promise<Server> {
    return new Promise((resolve, reject) => { const server = app.listen(port, '127.0.0.1', () => resolve(server)); server.once('error', reject); });
}
async function closeAll() { await Promise.all(servers.map(server => new Promise<void>(resolve => server.close(() => resolve())))); }
async function main() {
    const settings = readConfig();
    servers.push(await listen(makeFakeProvider().app, 4014));
    servers.push(await listen(createApp({ events: makeEventsRepository(), weather: makeWeatherClient(settings) }), 3014));
    console.log('CampusHub: http://127.0.0.1:3014');
    console.log('Fake provider: http://127.0.0.1:4014 (success)');
}
for (const event of ['SIGINT', 'SIGTERM'] as const)
    process.once(event, () => { void closeAll().then(() => process.exit(0)); });
main().catch(async () => { console.error('Startup failed. Check ports 3014/4014 and PROVIDER_BASE_URL.'); await closeAll(); process.exitCode = 1; });
