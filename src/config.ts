import 'dotenv/config';import {z} from 'zod';
export const config=z.object({PORT:z.coerce.number().int().positive().max(65535).default(3111),JWT_SECRET:z.string().min(32),REDIS_URL:z.string().url(),CACHE_NAMESPACE:z.string().min(8).regex(/:$/)}).parse(process.env);
