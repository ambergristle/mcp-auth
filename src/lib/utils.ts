import type { Context } from 'hono';
import { env } from 'hono/adapter';
import { EnvVars } from '../../types';

export const isProduction = (c: Context) => {
  return env<EnvVars>(c).ENVIRONMENT === 'production';
}