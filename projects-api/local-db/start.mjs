// Локальний PostgreSQL: власні файли в папці .pgdata, порт 5440, користувач postgres, пароль postgres.
// Права адміністратора не потрібні. Залиште це вікно відкритим; зупинка — Ctrl+C.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const PORT = Number(process.env.LOCAL_PG_PORT) || 5440;
const dir = resolve(process.cwd(), '..', '.pgdata');

const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
});

if (!existsSync(resolve(dir, 'PG_VERSION'))) {
  console.log('First start: initialising database files...');
  await pg.initialise();
}
await pg.start();

for (const name of ['campushub', 'campushub_test']) {
  try {
    await pg.createDatabase(name);
    console.log(`Database ${name} created`);
  } catch {
    console.log(`Database ${name} already exists`);
  }
}

console.log(`\nLOCAL POSTGRESQL READY: localhost:${PORT}, user postgres, password postgres`);
console.log('Keep this window open. Stop with Ctrl+C.\n');

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
