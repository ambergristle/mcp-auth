import { Hono } from 'hono';
import { z } from 'zod';
import { zodValidator } from './middleware/zodValidator';
import { generateSecureRandomString } from './lib/auth';
import { dbProvider } from './middleware/dbProvider';
import * as schemas from './db/schema';

const ZClientMetadata = z.object({
  redirect_uris: z.string().array(),
  token_endpoint_auth_method: z.enum([
    'none',
    'client_secret_post',
    'client_secret_basic'
  ]).default('client_secret_basic').optional(), // if none === public (can't store/use secret)
  grant_types: z.enum([
    'authorization_code',
    'implicit',
    'password',
    'client_credentials',
    'refresh_token',
    'urn:ietf:params:oauth:grant-type:jwt-bearer',
    'urn:ietf:params:oauth:grant-type:saml2-bearer'
  ]).array().default(['authorization_code']).optional(),
  response_types: z.enum([
    'code',
    'token'
  ]).array().default(['code']).optional(),
  client_name: z.string().optional(),
  client_uri: z.string().optional(),
  logo_uri: z.string().optional(),
  scope: z.string().optional(), // space-separated list
  contacts: z.string().array().optional(),
  tos_uri: z.string().optional(),
  policy_uri: z.string().optional(),
  jwks_uri: z.string().optional(),
  // jwks: z.object({})
  software_id: z.string().optional(),
  software_version: z.string().optional(),
  software_statement: z.string().optional(), // takes precedence if included
});

const ZClientInfo = z.object({
  client_id: z.string(),
  client_secret: z.string(), // optional
  client_id_issued_at: z.number(), // optional
  client_secret_expires_at: z.number(), // required if secret included, 0 if no exp
});

type ErrorCode = 
  | 'invalid_redirect_uri'
  | 'invalid_client_metadata'
  | 'invalid_software_statement'
  | 'unapproved_software_statement'

// must support TLS
// authorization_code and implicit (redirect-based), redirect uris are required
// uris must be https or local
const auth = new Hono()

  /**
   * Return server metadata
   * https://datatracker.ietf.org/doc/html/rfc8414#section-2
   */
  .get('/.well-known/oauth-authorization-server', async (c) => {
    return c.json({
      issuer, // just host, or path? /mcp
      authorization_endpoint: `${issuer}/authorize`,
      token_endpoint: `${issuer}/token`,
      // jwks_uri: `${issuer}/jwks`,
      registration_endpoint: `${issuer}/registration`,
      scopes_supported: ['openid'],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      token_endpoint_auth_methods_supported: ['client_secret_basic', 'client_secret_post'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_signing_alg_values_supported: ['RS256'],
      // code_challenge_methods_supported: ['S256'],
    });
  })

  /**
   * Returns redirect 
   */
  .get('/authorize', async (c) => {

  })

  .get('/jwks', async (c) => {

  })

  /**
   * Generate client credentials (PKCE parameters, include resource parameter)
   * 
   * User-Agent must then use returned auth URL, code_challenge, and resource to authorize
   * 
   * @see https://datatracker.ietf.org/doc/html/rfc7591
   */
  .post(
    '/registration',
    zodValidator('json', ZClientMetadata),
    dbProvider,
    async (c) => {
      c.header('Access-Control-Allow-Origin', '*');
      c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
      c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      c.header('Access-Control-Max-Age', '86400');

      // client can present metadata, redirect urls
      // can be self-asserted or signed with a message authentication code (MAC)

      // a token can optionally be issued to auth calls to this endpoint
      // if no token, maybe rate limit

      // returns
      // registered client metadata: valid redirect uris, display name
      // unique client identifier
      // client secret

      // return invalid_client_metadata if grant types !== response types

      // warn if redirect uris don't match client/logo uri
      // reject if known is trying to change redirect uris
      // all uris should be checked

      const body = c.req.valid('json');

      const {
        redirect_uris,
        token_endpoint_auth_method,
        grant_types,
        response_types,
      } = body;

      // no grant type (default auth code)
      // or auth code, or implicit
      // and no redirect uris
      if (false) {
        return c.json({
            error: 'invalid_redirect_uri',
            error_description: '',
          }, 400);
      }

      if (grant_types && response_types) {
        if (grant_types.includes('authorization_code') && !response_types.includes('code')) {
          return c.json({
            error: 'invalid_client_metadata',
            error_description: '',
          }, 400);
        }

        if (grant_types.includes('implicit') && !response_types.includes('token')) {
          return c.json({
            error: 'invalid_client_metadata',
            error_description: '',
          }, 400);
        }
      }

      const clientType = token_endpoint_auth_method === 'none'
        ? 'public'
        : 'secure';

      const clientId = generateSecureRandomString(32);
      const clientSecret = clientType === 'public'
        ? undefined
        : generateSecureRandomString(32);

      await c.var.db
        .insert(schemas.OAuthClient)
        .values({
          clientId,
          type: clientType,
          name: body.client_name,
          logoURI: body.logo_uri,
          redirectURIs: body.redirect_uris.join(', '),
          authenticationScheme: token_endpoint_auth_method ?? 'client_secret_basic'
        });

      return c.json({
        client_id: clientId,
        ...(clientSecret && {
          client_secret: clientSecret,
        }),
        redirect_uris: [],
        token_endpoint_auth_method: ['client_secret_basic'], // also client_secret_post
        grant_types: ['authorization_code'], // client_credentials, refresh_token
        response_types: ['code'], // token (implicit)
        client_name: '',
        client_uri: '',
        logo_uri: '',
        scope: '',
        jwks_uri: '',
        // jwks: {}, // not both
        
      }, 201, {
        'Cache-Control': 'no-store',
        'Pragma': 'no-cache',
      });
    },
  )

  /** 
   * Generate access and refresh tokens
   */
  .post('/token', async (c) => {

  })

export default auth;