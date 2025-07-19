import { StreamableHTTPTransport } from '@hono/mcp';
import { Hono } from 'hono';
import { mcpServer } from './lib/mcp';

import { createMiddleware } from 'hono/factory';

const authorizeMCP = createMiddleware(async (c, next) => {
  // get session cookie from headers?
  const session = false;
  if (!session) {
    // const wwwAuthenticateValue = `Bearer resource_metadata=${baseURL}/api/auth/.well-known/oauth-authorization-server`;
    return c.json({
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32000,
        message: 'Unauthorized: Authentication Required',
        'www-authenticate': ''
      },
    }, 401, {
      'WWW-Authenticate': 'Bearer'
    });
  }

  await next();
});

const mcp = new Hono()

  .all('/', authorizeMCP, async (c) => {
    const transport = new StreamableHTTPTransport();
    await mcpServer.connect(transport);
    return transport.handleRequest(c);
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

    return c.json({
      resource, // required (base url?)
      authorization_servers,
      jwks_uri,
      scopes_supported: ['openid', 'profile'], // recommended
      bearer_methods_supported: ['header'], // body | query
      resource_signing_alg_values_supported: ['RS256'], // HS256
      resource_name, // recommended
      resource_documentation,
    });
  })

export default mcp;