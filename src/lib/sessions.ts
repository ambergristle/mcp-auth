import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { Sessions, Users, type Session, type User} from "../db/schema";
import type { DatabaseClient } from "../db/types";
import { generateSecureRandomString } from "./auth"
import { isProduction } from "./request";

// const generateSessionToken = async (): string => {
//   const bytes = new Uint8Array(20);
//   crypto.getRandomValues(bytes);
//   const token = encodeBase32(bytes).toLowerCase();
//   return token
// }

// https://lucia-auth.com/sessions/stateless-tokens
// const createSessionJWT = async (
//   session: Session
// ) => { }

interface SessionWithToken extends Session {
  token: string;
}

// REFRESH OPTIONS

// if inactivity window has elapsed since last refresh (e.g., 10 days), delete
// if allowed refresh interval has elapsed, update
// this prevents update on every request (e.g., only update if user still active after an hour)

// set session to expire after some window
// if session has expired, delete
// if past refresh threshold, reset expiration

const sessionLifetime = 1000 * 60 * 60 * 24 * 30; // 30 days
const refreshThreshold = 1000 * 60 * 60 * 24 * 15; // 15 days

export const createSession = async (
  db: DatabaseClient,
  userId: string,
): Promise<SessionWithToken> => {
  const expiresAt = new Date(Date.now() + sessionLifetime);

  const id = generateSecureRandomString(24);
  const secret = generateSecureRandomString(24);
  const secretHash = await hashSecret(secret);

  const token = `${id}.${secret}`;
  // todo: when to use `returning`
  const [session] = await db
    .insert(Sessions)
    .values({
      id,
      userId,
      secretHash,
      expiresAt,
    })
    .returning()

  if (!session) {
    throw new Error();
  }
    
  return {
    ...session,
    token,
  };
}

export const deleteSession = async (
  db: DatabaseClient,
  sessionId: string,
): Promise<void> => {
  await db
    .delete(Sessions)
    .where(eq(Sessions.id, sessionId));
}

export const deleteUserSessions = async (
  db: DatabaseClient,
  userId: string,
): Promise<void> => {
  await db
    .delete(Sessions)
    .where(eq(Sessions.userId, userId)); 
}

const getSession = async (
  db: DatabaseClient,
  sessionId: string,
): Promise<Session | null> => {
  const [session] = await db
    .select()
    .from(Sessions)
    .where(eq(Sessions.id, sessionId))
    .limit(1)

  if (!session) {
    return null;
  }

  // if (Date.now() = session.lastVerifiedAt.getTime() >= inactivityTimeout)
  // if (Date.now() - session.createdAt.getTime() >= sessionExpiresIn) {
  //   await deleteSession(db, sessionId);
  //   return null;
  // }

  return session;
}

// if fails, delete cookie
export const validateSession = async (
  db: DatabaseClient,
  token: string,
): Promise<{ session: Session; user: User; } | { session: null; user: null; }> => {
  // todo: just encode id?
  const tokenParts = token.split('.');
  if (tokenParts.length !== 2) {
    // todo: errors?
    return { session: null, user: null };
  }

  const [sessionId, sessionSecret] = tokenParts;

  const [result] = await db
    .select()
    .from(Sessions)
    .where(eq(Sessions.id, sessionId))
    .innerJoin(Users, eq(Sessions.userId, Users.id))

  if (!result || !result.sessions || !result.users) {
    return { session: null, user: null };
  }

  const {
    sessions: session,
    users: user,
  } = result;

  const tokenSecretHash = await hashSecret(sessionSecret);
  const secretIsValid = constantTimeEqual(tokenSecretHash, session.secretHash);
  if (!secretIsValid) {
    return { session: null, user: null };
  }

  if (Date.now() >= session.expiresAt.getTime()) {
    await deleteSession(db, sessionId);
    return { session: null, user: null };
  }

  if (Date.now() >= session.expiresAt.getTime() - refreshThreshold) {
    session.expiresAt = new Date(Date.now() + sessionLifetime);
    await db
      .update(Sessions)
      .set({ expiresAt: session.expiresAt })
      .where(eq(Sessions.id, sessionId));
  }

  return { session, user };
}

// //

const SESSION_TOKEN_COOKIE_NAME = 'session';

type EnvWithDB = {
  Variables: { db: DatabaseClient; }
}

export const getCurrentSession = async <Env extends EnvWithDB>(c: Context<Env>) => {
  const token = getCookie(c, SESSION_TOKEN_COOKIE_NAME);
  if (!token) {
    return { session: null, user: null };
  }

  const result = await validateSession(c.var.db, token);
  return result;
}

export const deleteSessionTokenCookie = (c: Context) => {
  setCookie(c, SESSION_TOKEN_COOKIE_NAME, '', {
    path: '/',
    secure: isProduction(c),
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 0,
  });
}

const tenMinutes = 60 * 10;
export const setSessionTokenCookie = (c: Context, token: string) => {
  setCookie(c, SESSION_TOKEN_COOKIE_NAME, token, {
    path: '/',
    secure: isProduction(c),
    httpOnly: true,
    sameSite: 'lax',
    maxAge: tenMinutes,
    // expiresAt
  });
}

// //

const constantTimeEqual = (a: Uint8Array, b: Uint8Array): boolean => {
  if (a.byteLength !== b.byteLength) {
    return false;
  }

  let c = 0;
  // todo: how does this work?
  for (let i = 0; i < a.byteLength; i++) {
    c |= a[i] ^ b[i];
  }

  return c === 0;
}

const hashSecret = async (secret: string): Promise<Uint8Array> => {
  const bytes = new TextEncoder().encode(secret);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return new Uint8Array(hashBuffer);
}