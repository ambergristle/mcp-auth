import { Hono } from 'hono';
import { dbProvider } from '../../middleware/dbProvider';
import { z } from 'zod';
import { generateSecureRandomString } from '../../lib/auth';
import { zodValidator } from '../../middleware/zodValidator';
import { Clients } from '../../db/schema';

const ALLOWED_AUTH_METHODS = ['none', 'client_secret_basic'];

const ZRegistrationRequestData = z.object({
  // todo: abstract redirect uri validation
  // required since flow(s) require redirects
  redirect_uris: z.string().array(),
  // default: client_secret_basic
  token_endpoint_auth_method: z.enum([
    'none',
    'client_secret_post',
    'client_secret_basic',
  ]).optional(),
  // default: authorization_code ONLY
  grant_types: z.enum([
    'authorization_code',
    'implicit',
    'password',
    'client_credentials',
    'refresh_token',
    'urn:ietf:params:oauth:grant-type:jwt-bearer',
    'urn:ietf:params:oauth:grant-type:saml2-bearer',
  ]).array().optional(),
  // default: code ONLY
  response_types: z.enum([
    'code',
    'token',
  ]).array().optional(),
  client_name: z.string().optional(),
  // todo: validate uri, legit page
  client_uri: z.string().optional(),
  // todo: validate uri, legit image
  logo_uri: z.string().optional(),
  // can be defaulted
  scope: z.string().optional(),
  contacts: z.string().array().optional(),
  // todo: validate uri, legit page, should be displayed if provided
  tos_uri: z.string().optional(),
  // todo: validate uri, legit page, should be displayed if provided
  policy_uri: z.string().optional(),
  // todo: validate uri, legit jwk set
  // preferred over jwks
  jwks_uri: z.string().optional(),
  // https://datatracker.ietf.org/doc/html/rfc7517
  jwks: z.looseObject({}).optional(),
  software_id: z.string().optional(),
  software_version: z.string().optional(),
  software_statement: z.string().optional(),
  metadata: z.looseObject({}).optional(),
});

const register = new Hono()

  .options('/register', (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    return c.body(null);
  })

  .post(
      '/register',
      zodValidator('json', ZRegistrationRequestData),
      dbProvider,
      async (c) => {
        c.header('Access-Control-Allow-Origin', '*');
        c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
        c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        c.header('Access-Control-Max-Age', '86400');
  
        // {
        //   redirect_uris: [ 'http://localhost:6274/oauth/callback/debug' ],
        //   token_endpoint_auth_method: 'none',
        //   grant_types: [ 'authorization_code', 'refresh_token' ],
        //   response_types: [ 'code' ],
        //   client_name: 'MCP Inspector',
        //   client_uri: 'https://github.com/modelcontextprotocol/inspector',
        //   scope: 'openid',
        // }
        const body = c.req.valid('json');
        
        // todo: get session; or redirect/reject?

        // reject software statement

        const token_endpoint_auth_method = body.token_endpoint_auth_method ?? 'client_secret_basic';
        if (!ALLOWED_AUTH_METHODS.includes(token_endpoint_auth_method)) {
          throw new Error();
        }

        // must include auth_code
        const grant_types = body.grant_types ?? ['authorization_code'];
        if (invalidGrantTypes) {}

        const response_types = body.response_types ?? ['code'];
        // or has auth && !code
        if (invalidResponseTypes) {}

        const scopes = body.scope?.split(' ') ?? []; // default

        //

        const clientType = token_endpoint_auth_method === 'none'
          ? 'public'
          : 'confidential';

        const clientId = generateSecureRandomString(32);
        const client_id_issued_at = Date.now();

        // secret issued at?
        // todo: add secret expiration?
        const clientSecret = clientType === 'public'
          ? undefined
          : generateSecureRandomString(32);

        const client = {
          client_id: clientId,
          client_id_issued_at,
          ...(clientSecret && {
            client_secret: clientSecret,
            client_secret_expires_at: 0, // never, utc seconds
          }),

          ...body,
          token_endpoint_auth_method, // 'client_secret_basic'
          grant_types, // ['authorization_code', 'refresh_token']
          response_types, // ['code']
          scope: scopes.join(' '),
        }

        await c.var.db
          .insert(Clients)
          .values({
            clientId,
            // todo: userId: session.userId,
            name: body.client_name,
            logoUri: body.logo_uri,
            type: clientType,
            authenticationScheme: body.token_endpoint_auth_method ?? 'client_secret_basic',
            redirectUris: body.redirect_uris.join(', '),
            ...(clientSecret && { clientSecret }),
            disabled: false,
            metadata: body.metadata ? JSON.stringify(body.metadata) : null,
          });
  
        return c.json(client, 201, {
          'Cache-Control': 'no-store',
          'Pragma': 'no-cache',
        });
      },
    )

export default register;

// if (!body.grant_types) {
//   body.grant_types = ['authorization_code'];
// }

// const hasAuthCodeGrant = body.grant_types.includes('authorization_code');
// // todo: reject implicit
// const hasImplicitGrant = body.grant_types.includes('implicit');

// const missingRedirectURIs = !body.redirect_uris || body.redirect_uris.length === 0; 

// if ((hasAuthCodeGrant || hasImplicitGrant) && missingRedirectURIs) {
//   return c.json({
//     error: 'invalid_redirect_uri',
//   }, 400);
// }

// if (body.response_types) {
//   if (hasAuthCodeGrant && !body.response_types.includes('code')) {
//     return c.json({
//       error: 'invalid_client_metadata',
//     }, 400);
//   }

//   if (hasImplicitGrant && !body.response_types.includes('token')) {
//     return c.json({
//       error: 'invalid_client_metadata',
//     }, 400);
//   }
// }