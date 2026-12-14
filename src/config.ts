export interface WeatherConfig {
    baseUrl: URL;
}
export function readConfig(env: NodeJS.ProcessEnv = process.env): WeatherConfig {
    const url = new URL(env.PROVIDER_BASE_URL ?? 'http://127.0.0.1:4014');
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/')
        throw new Error('PROVIDER_BASE_URL must be an HTTP(S) origin without credentials or query');
    return { baseUrl: url };
}
