import type { ValidationTargets } from 'hono';
import { validator } from 'hono/validator';
import { z } from 'zod';

export const zodValidator = <
  Target extends keyof ValidationTargets,
  Schema extends z.ZodSchema
>(target: Target, schema: Schema) => {
  return validator(target, async (value): Promise<z.output<Schema>> => {
    const result = await schema.safeParseAsync(value);

    if (!result.success) {
      throw new Error();
    }

    return result.data;
  });
}