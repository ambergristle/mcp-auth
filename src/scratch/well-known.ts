import { Hono } from 'hono';
import mcp from './mcp';

const wellKnown = new Hono()

  .get('/oauth-authorization-server', (c) => {
    c.header('Content-Type', 'application/json');

    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    const issuer = '';
    const baseUrl = '';

    if (!issuer || !baseUrl) {
      // throw error?
      return c.json(null);
    }

    return c.json({
      issuer,
      authorization_endpoint: `${baseUrl}/mcp/authorize`,
      token_endpoint: `${baseUrl}/mcp/token`,
      userinfo_endpoint: `${baseUrl}/mcp/userinfo`,
      jwks_uri: `${baseUrl}/mcp/jwks`,
      registration_endpoint: `${baseUrl}/mcp/registration`,
      scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      acr_values_supported: ['urn:mace:incommon:iap:silver', 'urn:mace:incommon:iap:bronze'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256', 'none'],
      token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
      code_challenge_methods_supported: ['S256'],
      claims_supported: ['sub', 'iss', 'aud', 'exp', 'nbf', 'iat', 'jti', 'email', 'email_verified', 'name']
    });
  })

export default wellKnown;
