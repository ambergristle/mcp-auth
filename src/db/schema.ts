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
  providerID: text().notNull(), // unique?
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
