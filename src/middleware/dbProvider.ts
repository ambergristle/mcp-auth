import { createClient } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { env } from 'hono/adapter';
import { createMiddleware } from 'hono/factory';
import { EnvVars } from '../types';

export const dbProvider = createMiddleware<{
  Variables: {
    db: LibSQLDatabase;
  };
}>(async (c, next) => {
  if (!c.var.db) {
    const {
      DATABASE_URL,
      DATABASE_AUTH_TOKEN,
    } = env<EnvVars>(c);

    const client = createClient({
        url: DATABASE_URL,
        authToken: DATABASE_AUTH_TOKEN,
    });

    const db = drizzle(client, {
      casing: 'snake_case',
    });

    c.set('db', db);
  }

  await next();
});
