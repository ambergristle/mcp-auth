import { Hono } from 'hono';
import { config } from './lib/mcp-auth/config';
import { cors } from './lib/mcp-auth/middleware/cors';
import { handleAuthorize } from './lib/mcp-auth/handlers/authorize';
import { handleRegister } from './lib/mcp-auth/handlers/register';
import { handleToken } from './lib/mcp-auth/handlers/token';

import type { OAuthMetadata } from '@modelcontextprotocol/sdk/shared/auth';
import { authenticate } from './lib/mcp-auth/middleware/authenticate';
import { authenticateProvider, authorizeProvider, registerProvider, tokenProvider } from './db/provider';


const auth = new Hono()

  .use('/authorize', cors({
    methods: ['GET', 'POST'],
    authenticated: false,
  }))

  .on(['GET', 'POST'], '/authorize', handleAuthorize({
    adapter: authorizeProvider,
  }))

  .use('/register', authorize({
    adapter: (c) => {}
  }))

  .use('/register', cors({
    methods: ['POST'],
    authenticated: false,
  }))

  .post('/register', handleRegister({
    adapter: registerProvider,
  }))

  .use('/token', cors({
    methods: ['POST'],
    authenticated: false,
  }))

  .use('/token', authenticate({
    adapter: authenticateProvider,
  }))

  .post('/token', handleToken({
    adapter: tokenProvider,
  }))


  .use('/.well-known/oauth-authorization-server', cors({
    methods: ['GET'],
    authenticated: false,
  }))

  /**
   * Return server metadata
   * @see https://datatracker.ietf.org/doc/html/rfc8414#section-2
   */
  .get('/.well-known/oauth-authorization-server', async (c) => {
    const metadata: OAuthMetadata = {
      issuer: config.issuerUrl,
      registration_endpoint: `${config.issuerUrl}/register`,
      authorization_endpoint: `${config.issuerUrl}/authorize`,
      token_endpoint: `${config.issuerUrl}/token`,
      scopes_supported: config.supportedScopes,
      grant_types_supported: config.grantTypes,
      response_types_supported: config.responseTypes,
      response_modes_supported: ['query'],
      token_endpoint_auth_methods_supported: config.tokenAuthMethods,
      code_challenge_methods_supported: ['S256'], // todo: or plain
    }

    return c.json(metadata);
  });

export default auth;