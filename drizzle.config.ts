import { defineConfig } from 'drizzle-kit';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('Invalid Configuration: Missing DATABASE_URL')
}

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle/migrations',
  casing: 'snake_case',
  dbCredentials: {
    url: DATABASE_URL,
  },
  // strict: true,
});