import type { Context } from "hono";
import { getCookie, getSignedCookie } from "hono/cookie";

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