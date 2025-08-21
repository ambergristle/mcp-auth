import {
  blob,
  integer,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

const uuid = () => crypto.randomUUID();
const now = () => new Date();

export const Clients = sqliteTable('clients', {
  clientId: text().notNull(),
  // userId: text().notNull(),
  scope: text().notNull(),
  grantTypes: text().notNull(),
  redirectUris: text(),
  authMethod: text().notNull().$type<'client_secret_basic' | 'client_secret_post' | 'none'>(),
  clientSecret: text(),
  clientSecretExpiresAt: integer(),
  metadata: text(), // json?
});

// export const Tokens = sqliteTable('tokens', {
//   clientId: text().notNull(),
//   authGrantId: text(),
//   scope: text().notNull(),
//   accessToken: text().notNull().unique(),
//   accessTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
//   accessTokenRevoked: integer({ mode: 'boolean' }).default(false),
//   refreshToken: text().notNull().unique(),
//   refreshTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
//   refreshTokenRevoked: integer({ mode: 'boolean' }).default(false),
//   refreshTokenExchanged: integer({ mode: 'boolean' }).default(false),
// });

export const AccessTokens = sqliteTable('access_tokens', {
  clientId: text().notNull(),
  authGrantId: text(),
  scope: text().notNull(),
  token: text().notNull().unique(),
  expiresAt: integer().notNull(),
  state: text({ enum: ['valid', 'revoked']}).notNull(),
});

export const RefreshTokens = sqliteTable('refresh_tokens', {
  clientId: text().notNull(),
  authGrantId: text().notNull(),
  grantScope: text().notNull(),
  scope: text().notNull(),
  token: text().notNull().unique(),
  expiresAt: integer().notNull(),
  state: text({ enum: ['valid', 'rotated', 'revoked']}).notNull(),
});

export const AuthorizationGrants = sqliteTable('authorization_grants', {
  id: text().primaryKey().$defaultFn(uuid),
  clientId: text().notNull(),
  // userId: text().notNull(),
  redirectUri: text().notNull(),
  scope: text().notNull(),
  code: text().notNull(),
  codeChallenge: text().notNull(),
  codeChallengeMethod: text().notNull(),
  expiresAt: integer().notNull(), // seconds
  exchanged: integer({ mode: 'boolean' }).default(false),
});
