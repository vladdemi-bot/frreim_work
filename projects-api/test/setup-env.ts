import { config } from 'dotenv';
import { resolve } from 'node:path';

// Завантажує тестову БД; вже задані змінні середовища не перезаписуються.
config({ path: resolve(__dirname, '../.env.test') });
