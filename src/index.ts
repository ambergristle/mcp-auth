import { Hono } from 'hono';
import { logger } from 'hono/logger'

import type { OAuthMetadata, OAuthProtectedResourceMetadata } from '@modelcontextprotocol/sdk/shared/auth';


const APP_NAME = 'mcp-demo';
const BASE_URL = 'http://localhost:3000';

const app = new Hono()
  .use(logger())

  .get('/error', (c) => {
    const error = c.req.query('error');

    return c.json({
      error
    });
  })

  .options('/.well-known/*', (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type');
    c.header('Access-Control-Max-Age', '86400');

    return c.body(null);
  })

  /**
   * Return resource metadata with auth server URL
   * @see https://datatracker.ietf.org/doc/html/rfc9728#name-protected-resource-metadata
   */
  .get('/.well-known/oauth-protected-resource', async (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    const metadata: OAuthProtectedResourceMetadata = {
      resource: BASE_URL,
      authorization_servers: [BASE_URL],
      // jwks_uri,
      scopes_supported: ['openid'],
      bearer_methods_supported: ['header'], // body
      resource_signing_alg_values_supported: ['RS256'], // HS256
      resource_name: APP_NAME, // recommended
    }

    return c.json(metadata);
  })

  /**
   * Return server metadata
   * https://datatracker.ietf.org/doc/html/rfc8414#section-2
   */
  .get('/.well-known/oauth-authorization-server', async (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    const metadata: OAuthMetadata = {
      issuer: BASE_URL,
      registration_endpoint: `${BASE_URL}/auth/register`,
      authorization_endpoint: `${BASE_URL}/auth/authorize`,
      token_endpoint: `${BASE_URL}/auth/token`,
      // jwks_uri: `${issuer}/jwks`,
      response_types_supported: ['code'],
      //
      scopes_supported: ['openid'],
      response_modes_supported: ['query'],
      token_endpoint_auth_methods_supported: ['client_secret_basic'],
      grant_types_supported: ['authorization_code'],
      token_endpoint_signing_alg_values_supported: ['RS256'],
      code_challenge_methods_supported: ['S256'],
    }

    return c.json(metadata);
  })

export default app;
