import { StreamableHTTPTransport } from '@hono/mcp';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp';
import { generateState, GitHub, OAuth2Tokens } from 'arctic';
import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { logger } from 'hono/logger'
import { config } from './lib/mcp-auth/config';
import { requireTLS } from './lib/mcp-auth/middleware/requireTLS';
import auth from './auth';

import type { OAuthProtectedResourceMetadata } from '@modelcontextprotocol/sdk/shared/auth';
import { dbProvider } from './middleware/dbProvider';
import { EnvVars } from '../types';
import { env } from 'hono/adapter';
import { z } from 'zod';
import { createSession, deleteSession, deleteSessionTokenCookie, getCurrentSession, setSessionTokenCookie } from './lib/sessions';
import { deleteOAuthStateCookie, getOAuthStateCookie, setOAuthStateCookie } from './lib/auth';
import { createUser, getUserWithProviderId } from './lib/users';
import { cors } from './lib/mcp-auth/middleware/cors';


const mcpServer = new McpServer({
  name: 'mcp-server',
  version: '0.0.1',
});

const app = new Hono()

  .use(logger())

  .use('*', requireTLS())

  .route('/auth', auth)

  // #region /mcp

  .all('/mcp', async (c) => {
    const transport = new StreamableHTTPTransport();
    await mcpServer.connect(transport);
    return transport.handleRequest(c);
  })

  // #endregion

  // #region /.well-known

  .use('/.well-known/*', cors({
      methods: ['GET'],
      authenticated: false,
    }))
  
  /**
   * Return resource metadata with auth server URL
   * @see https://datatracker.ietf.org/doc/html/rfc9728#name-protected-resource-metadata
   */
  .get('/.well-known/oauth-protected-resource', async (c) => {
    const metadata: OAuthProtectedResourceMetadata = {
      resource: config.resourceUrl,
      authorization_servers: [config.issuerUrl],
      scopes_supported: config.supportedScopes,
      bearer_methods_supported: ['header', 'body'],
      resource_signing_alg_values_supported: ['RS256'], // todo: or HS256
      resource_name: config.appName,
    }

    return c.json(metadata);
  })

  // #endregion

  // #region /login

  .use('*', dbProvider)

  .post('/logout', async (c) => {
    // todo: is the join on user necessary here?
    const { session } = await getCurrentSession(c);

    if (!session) {
      return c.body(null, 401);
    }

    await deleteSession(c.var.db, session.id)
    deleteSessionTokenCookie(c);

    return c.redirect('/')
  })

  .use(
    '/login*', 
    createMiddleware<{
      Variables: {
        github: GitHub;
      }
    }>(async (c, next) => {
      if (!c.var.github) {
        const {
          GITHUB_CLIENT_ID,
          GITHUB_CLIENT_SECRET,
        } = env<EnvVars>(c);
    
        const github = new GitHub(
          GITHUB_CLIENT_ID,
          GITHUB_CLIENT_SECRET,
          'http://localhost:3000/login/webhook',
        );
    
        c.set('github', github);
      }
    
      await next();
    })
  )

  .get('/login', async (c) => {
    const { session } = await getCurrentSession(c);
    if (session) {
      return c.redirect('/');
    }

    const state = generateState();
    const url = c.var.github.createAuthorizationURL(state, ['read:user']);

    setOAuthStateCookie(c, state);

    return c.redirect(url, 302);
  })

  .get('/login/webhook', async (c) => {
    const { code, state } = z.object({
      code: z.string(),
      state: z.string(),
    }).partial().parse(c.req.query());
    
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
      providerId: githubUserId,
    });

    // generateSessionToken
    const session = await createSession(c.var.db, newUser.id);
    setSessionTokenCookie(c, session.token);
    deleteOAuthStateCookie(c);

    return c.redirect('/', 302);
  });

  // #endregion

export default app;
