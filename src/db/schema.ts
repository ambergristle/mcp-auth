import {
  blob,
  integer,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

const uuid = () => crypto.randomUUID();
const now = () => new Date();

const timestamps = {
  createdAt: integer({ mode: 'timestamp' }).$defaultFn(now),
  updatedAt: integer({ mode: 'timestamp' }).$defaultFn(now),
};

export type User = typeof Users.$inferInsert;
export const Users = sqliteTable('users', {
  id: text().primaryKey().$defaultFn(uuid),
  username: text().notNull(),
  provider: text().notNull(),
  providerId: text().notNull(), // unique?
  // email
  // emailVerified
  ...timestamps,
});

export type Session = typeof Sessions.$inferInsert;
// todo: strict
export const Sessions = sqliteTable('sessions', {
  id: text().primaryKey().$defaultFn(uuid),
  // token or w/e
  userId: text().references(() => Users.id).notNull(),
  secretHash: blob().$type<Uint8Array>().notNull(),
  expiresAt: integer({ mode: 'timestamp' }).notNull(),
  // ipAddress
  // userAgent
  ...timestamps,
});

// oauth

export const AccessTokens = sqliteTable('access_tokens', {
  id: text().primaryKey().$defaultFn(uuid),
  clientId: text().notNull(),
  userId: text().notNull(),
  scope: text().notNull(),
  accessToken: text().notNull().unique(),
  accessTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
  refreshToken: text().notNull().unique(),
  refreshTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
  ...timestamps,
});

export type Client = typeof Clients.$inferSelect;
export const Clients = sqliteTable('clients', {
  id: text().primaryKey().$defaultFn(uuid),
  clientId: text().notNull(),
  userId: text().notNull(),
  name: text(),
  logoUri: text(),
  scope: text(),
  redirectUris: text().notNull(),
  type: text().notNull(),
  authenticationScheme: text().notNull(),
  clientSecret: text(),
  disabled: integer({ mode: 'boolean' }).default(false),
  metadata: text(), // json?
  ...timestamps,
});

export const VerificationCodes = sqliteTable('verification_codes', {
  id: text().primaryKey().$defaultFn(uuid),
  code: text().notNull(),
  value: text().notNull(),
  expiresAt: integer({ mode: 'timestamp' }).notNull(),
  ...timestamps,
});
