import { Hono } from 'hono';
import { config } from '../lib/oauth/config';

import type { OAuthMetadata, OAuthProtectedResourceMetadata } from '@modelcontextprotocol/sdk/shared/auth';


const wellKnown = new Hono()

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
      resource: config.baseUrl,
      authorization_servers: [config.baseUrl],
      // jwks_uri,
      scopes_supported: config.supportedScopes,
      bearer_methods_supported: ['header'], // todo: or body
      resource_signing_alg_values_supported: ['RS256'], // todo: or HS256
      resource_name: config.appName,
    }

    return c.json(metadata);
  })

  /**
   * Return server metadata
   * @see https://datatracker.ietf.org/doc/html/rfc8414#section-2
   */
  .get('/.well-known/oauth-authorization-server', async (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    const metadata: OAuthMetadata = {
      issuer: config.baseUrl,
      registration_endpoint: `${config.baseUrl}/auth/register`,
      authorization_endpoint: `${config.baseUrl}/auth/authorize`,
      token_endpoint: `${config.baseUrl}/auth/token`,
      //
      scopes_supported: config.supportedScopes,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      token_endpoint_auth_methods_supported: ['client_secret_basic'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_signing_alg_values_supported: ['RS256'],
      code_challenge_methods_supported: ['S256'], // todo: or plain
    }

    return c.json(metadata);
  })

export default wellKnown;
