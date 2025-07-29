import {  generateState, OAuth2Tokens } from 'arctic';
import { Hono } from 'hono';
import { z } from 'zod';
import { githubOAuthProvider } from '../middleware/githubOAuthProvider';
import { zodValidator } from '../middleware/zodValidator';
import { createUser, getUserWithProviderId } from '../lib/users';
import { dbProvider } from '../middleware/dbProvider';
import { createSession, deleteSession, deleteSessionTokenCookie, getCurrentSession, setSessionTokenCookie } from '../lib/sessions';
import { deleteOAuthStateCookie, getOAuthStateCookie, setOAuthStateCookie } from '../lib/oauth';

// https://thecopenhagenbook.com/oauth

// todo: github-specific
const auth = new Hono()

  .get('/login', dbProvider, githubOAuthProvider, async (c) => {
    const { session } = await getCurrentSession(c);
    if (session) {
      return c.redirect('/');
    }

    const state = generateState();
    const url = c.var.github.createAuthorizationURL(state, ['read:user']);

    setOAuthStateCookie(c, state);

    return c.redirect(url, 302);
  })

  .get(
    '/login/webhook',
    zodValidator(
      'query',
      // todo: abstract?
      z.object({
        code: z.string(),
        state: z.string(),
      }).partial(),
    ),
    dbProvider,
    githubOAuthProvider,
    async (c) => {
      const { code, state } = c.req.valid('query');
      const storedState = getOAuthStateCookie(c);

      if (!code || !state || !storedState) {
        // todo: errors
        return c.body(null, 400);
      }

      if (state !== storedState) {
        return c.body(null, 400);
      }

      let tokens: OAuth2Tokens;
      try {
        tokens = await c.var.github.validateAuthorizationCode(code)
      } catch (error) {
        return c.body(null, 400);
      }

      // todo: abstract?
      const githubUserResponse = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokens.accessToken()}`,
        }
      });

      if (!githubUserResponse.ok) {
        return c.body(null, 401);
      }

      const {
        id: githubUserId,
        login: githubUserName,
      } = await githubUserResponse.json();

      // todo: consolidate?
      const user = await getUserWithProviderId(c.var.db, githubUserId);
      if (user !== null) {
        // generateSessionToken
        const session = await createSession(c.var.db, user.id);
        setSessionTokenCookie(c, session.token);
        deleteOAuthStateCookie(c);

        return c.redirect('/', 302);
      }

      const newUser = await createUser(c.var.db, {
        username: githubUserName,
        provider: 'github',
        providerID: githubUserId,
      });

      // generateSessionToken
      const session = await createSession(c.var.db, newUser.id);
      setSessionTokenCookie(c, session.token);
      deleteOAuthStateCookie(c);

      return c.redirect('/', 302);
    }
  )

  .post('/logout', dbProvider, async (c) => {
    // todo: is the join on user necessary here?
    const { session } = await getCurrentSession(c);

    if (!session) {
      return c.body(null, 401);
    }

    await deleteSession(c.var.db, session.id)
    deleteSessionTokenCookie(c);

    return c.redirect('/')
  })

export default auth;