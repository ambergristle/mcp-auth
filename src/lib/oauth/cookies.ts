import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { isProduction } from "../request";

const OAUTH_STATE_COOKIE_NAME = 'oauth_state';

export const getOAuthStateCookie = (c: Context): string | undefined => {
  return getCookie(c, OAUTH_STATE_COOKIE_NAME);
}

export const deleteOAuthStateCookie = (c: Context): void => {
  setCookie(c, OAUTH_STATE_COOKIE_NAME, '', {
    path: '/',
    secure: isProduction(c),
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 0,
  });
}

const tenMinutes = 60 * 10;
export const setOAuthStateCookie = (c: Context, state: string): void => {
  setCookie(c, OAUTH_STATE_COOKIE_NAME, state, {
    path: '/',
    secure: isProduction(c),
    httpOnly: true,
    sameSite: 'lax',
    maxAge: tenMinutes,
  });
}