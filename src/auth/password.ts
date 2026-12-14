// Готовий helper. Не входить у студентські TODO.
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
const N = 131072, r = 8, p = 1, keyLength = 64;
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, { N, r, p, maxmem: 256 * 1024 * 1024 }, (err, key) => err ? reject(err) : resolve(key));
});
export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await derive(password, salt);
    return `scrypt$${N}$${r}$${p}$${salt.toString('hex')}$${key.toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt' || parts[1] !== String(N) || parts[2] !== String(r) || parts[3] !== String(p) ||
        !/^[a-f0-9]{32}$/.test(parts[4]) || !/^[a-f0-9]{128}$/.test(parts[5]))
        throw new Error('Invalid stored hash');
    const expected = Buffer.from(parts[5], 'hex');
    const actual = await derive(password, Buffer.from(parts[4], 'hex'));
    return timingSafeEqual(actual, expected);
}
