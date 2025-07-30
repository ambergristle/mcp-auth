import { Hono } from 'hono';
import { dbProvider } from '../../middleware/dbProvider';
import { generateSecureRandomString } from '../../lib/auth';
import { zodValidator } from '../../middleware/zodValidator';
import { Clients } from '../../db/schema';
import { ZRegistrationRequestData } from '../../lib/oauth/schemas';


const ALLOWED_AUTH_METHODS = ['none', 'client_secret_basic'];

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
            userId: session.userId,
            name: client.client_name,
            logoUri: client.logo_uri,
            scope: client.scope,
            redirectUris: body.redirect_uris.join(', '),
            type: clientType,
            authenticationScheme: client.token_endpoint_auth_method,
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