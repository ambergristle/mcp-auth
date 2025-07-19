import { generateState } from 'arctic';
import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { githubOAuthProvider } from '../middleware/githubOAuthProvider';
import { zodValidator } from '../middleware/zodValidator';
import { isProduction } from '../utils';

const COOKIE_NAME = 'oauth_state';

const ZOAuthWebhookParams = z.object({
  code: z.string(),
  state: z.string(),
});

const app = new Hono()
  .use('*', githubOAuthProvider)

  .get('/login', async (c) => {
    const state = generateState();
    const url = c.var.github.createAuthorizationURL(state, [
      // scopes
    ]);

    setCookie(c, COOKIE_NAME, state, {
      path: '/',
      secure: isProduction(c),
      httpOnly: true,
      maxAge: 60 * 10,
      sameSite: 'lax',
    });

    return c.redirect(url, 302);
  })

  .get(
    '/webhook',
    zodValidator('param', ZOAuthWebhookParams),
    async (c) => {
      const { code, state } = c.req.valid('param');
      const storedState = getCookie(c, COOKIE_NAME);

      if (state !== storedState) {
        throw new Error();
      }

      const tokens = await c.var.github.validateAuthorizationCode(code)
        .catch((error) => {
          throw new Error();
        });

      const response = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokens.accessToken()}`,
        }
      });

      if (!response.ok) {
        throw new Error();
      }

      const {
        id: githubUserId,
        login: githubUserName,
      } = await response.json();

      // get user with github id
      const user = null; // get or create?

      if (user !== null) {
        // generate session token
        // create session
        // set session token cookie
        
      } else {
        // create new user
        // create session
        // set session token cookie
      }

      return c.redirect('/', 302);
    },
  )