import { PROVIDER_MODES } from '../src/fake-provider';
async function main() {
    const mode = process.argv[2];
    if (!PROVIDER_MODES.includes(mode as typeof PROVIDER_MODES[number]))
        throw new Error('Use: ' + PROVIDER_MODES.join(' | '));
    const response = await fetch('http://127.0.0.1:4014/_demo/mode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode }), signal: AbortSignal.timeout(2000) });
    if (!response.ok)
        throw new Error('Mode change failed');
    console.log('Provider mode: ' + mode);
}
main().catch(() => { console.error('Check npm start is running. Modes: ' + PROVIDER_MODES.join(', ')); process.exitCode = 1; });
