import {
  blob,
  integer,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

// required
const metadata = {
  // id: text().primaryKey(),
  createdAt: integer({ mode: 'timestamp' }),
  updatedAt: integer({ mode: 'timestamp' }),
};

// https://github.com/better-auth/better-auth/blob/5242d82aa8ede7980ebd044cbba5a23a0c5657ce/packages/better-auth/src/plugins/oidc-provider/schema.ts
export const OAuthClient = sqliteTable('oauth_clients', {
  clientId: text().notNull().unique(), // unique
  // userId: text(),
  name: text().notNull(),
  logoURI: text(),
  authenticationScheme: text().notNull(),
  type: text().notNull(),
  disabled: integer({ mode: 'boolean' }).default(false),
  clientSecret: text().notNull(),
  redirectURIs: text().notNull(),
  metadata: text(), // json?
  ...metadata,
});

export const OAuthAccessToken = sqliteTable('oauth_access_tokens', {
  clientId: text().notNull(),
  userId: text(),
  scopes: text().notNull(),
  accessToken: text().notNull().unique(),
  accessTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
  refreshToken: text().notNull().unique(),
  refreshTokenExpiresAt: integer({ mode: 'timestamp' }).notNull(),
  ...metadata,
});

export const OAuthConsent = sqliteTable('oauth_consents', {
  clientId: text().notNull(),
  userId: text().notNull(),
  scopes: text().notNull(),
  consentGiven: integer({ mode: 'boolean' }).default(false),
  ...metadata,
});

export const Verification = sqliteTable('verification', {
  ...metadata,
  identifier: text().notNull(), // code
  value: text().notNull(),
  expiresAt: integer({ mode: 'timestamp' }).notNull(),
});




const Client = sqliteTable('clients', {
  ...metadata,
  name: text(),
  icon: text(),
  metadata: text({ mode: 'json' }),
  clientId: text(),
  clientSecret: text(),
  redirectUrls: text({ mode: 'json' }),
  type: text(), // enum?
  authenticationScheme: text(),
  disabled: integer({ mode: 'boolean' }),
  userId: text(),
});

// rate limit: key, count, last request

const Account = sqliteTable('accounts', {
  ...metadata, // required
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text().notNull(), // cascade user
  accessToken: text(),
  accessTokenExpiresAt: integer({ mode: 'timestamp' }),
  refreshToken: text(),
  refreshTokenExpiresAt: integer({ mode: 'timestamp' }),
  idToken: text(),
  scope: text(),
  // password?
  clientId: text(),
});

const User = sqliteTable('Users', {
  ...metadata, // required
  name: text().notNull(), // sortable
  email: text().notNull(), // sortable
  emailVerified: integer({ mode: 'boolean' }).default(false)
});

const Session = sqliteTable('sessions', {
  ...metadata, // required
  expiresAt: integer({ mode: 'timestamp' }).notNull(),
  token: text().notNull().unique(), // unique
  ipAddress: text(),
  userAgent: text(),
  userId: text().notNull(), // cascade user
});