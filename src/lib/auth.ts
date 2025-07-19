import type { Context } from "hono";
import { getCookie, getSignedCookie } from "hono/cookie";

/**
 * @see https://lucia-auth.com/sessions/basic#generating-ids-and-secrets
 */
export const generateSecureRandomString = (length: number) => {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';

  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);

  let result = '';
  for (let i = 0; i < bytes.length; i++) {
    result += alphabet[bytes[i] >> 3];
  }

  return result;
}

const TOKEN_COOKIE_NAME = '';
const TOKEN_COOKIE_SECRET = '';
const DATA_COOKIE_NAME = '';

export const getSession = async (c: Context) => {
  const sessionToken = await getSignedCookie(c, TOKEN_COOKIE_NAME, TOKEN_COOKIE_SECRET);
  if (!sessionToken) {
    return null;
  }

  const sessionData = getCookie(c, DATA_COOKIE_NAME);
  const sessionPayload = sessionData
    ? sessionData
    : null;

    // validate cookie
}