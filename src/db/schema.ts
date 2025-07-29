import {
  blob,
  integer,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

const metadata = {
  createdAt: integer({ mode: 'timestamp' }),
  updatedAt: integer({ mode: 'timestamp' }),
};

export type User = typeof Users.$inferInsert;
export const Users = sqliteTable('users', {
  id: text().primaryKey(),
  username: text().notNull(),
  provider: text().notNull(),
  providerId: text().notNull(), // unique?
  // email
  // emailVerified
});

export type Session = typeof Sessions.$inferInsert;
// todo: strict
export const Sessions = sqliteTable('sessions', {
  id: text().primaryKey(),
  userId: text().references(() => Users.id).notNull(),
  secretHash: blob().$type<Uint8Array>().notNull(),
  expiresAt: integer({ mode: 'timestamp' }).notNull(),
  // ipAddress
  // userAgent
});

// oauth

export const AccessTokens = sqliteTable('access_tokens', {
  clientId: text().notNull(),
  userId: text(),
  scopes: text().notNull(),
  accessToken: text().notNull().unique(),
  accessTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
  refreshToken: text().notNull().unique(),
  refreshTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
  ...metadata,
});

export type Client = typeof Clients.$inferSelect;
export const Clients = sqliteTable('clients', {
  clientId: text().primaryKey(),
  redirectUris: text().notNull(),

  scope: text(),

  // userId: text(),
  name: text(), // required?
  logoUri: text(),
  type: text().notNull(),
  authenticationScheme: text().notNull(),
  clientSecret: text(), // hash?
  disabled: integer({ mode: 'boolean' }).default(false),
  metadata: text(), // json?
});

export const VerificationCodes = sqliteTable('verification_codes', {
  id: text().primaryKey(),
  code: text().notNull(),
  value: text().notNull(),
  expiresAt: integer({ mode: 'timestamp' }).notNull(),
});

// redirect_uris: z.ZodEffects<z.ZodArray<z.ZodString, "many">, string[], string[]>;
// token_endpoint_auth_method: z.ZodOptional<z.ZodString>;
// grant_types: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
// response_types: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
// client_name: z.ZodOptional<z.ZodString>;
// client_uri: z.ZodOptional<z.ZodString>;
// logo_uri: z.ZodOptional<z.ZodString>;
// scope: z.ZodOptional<z.ZodString>;
// contacts: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
// tos_uri: z.ZodOptional<z.ZodString>;
// policy_uri: z.ZodOptional<z.ZodString>;
// jwks_uri: z.ZodOptional<z.ZodString>;
// jwks: z.ZodOptional<z.ZodAny>;
// software_id: z.ZodOptional<z.ZodString>;
// software_version: z.ZodOptional<z.ZodString>;
// software_statement: z.ZodOptional<z.ZodString>;