// Готова схема. Не переписуйте її і не використовуйте coercion.
import { z } from 'zod';
export const weatherSchema = z.object({ temperature: z.number().finite().min(-100).max(70) });
export type Weather = z.infer<typeof weatherSchema>;
