import { Hono } from 'hono';
import { auth as parseBasicAuth } from 'hono/utils/basic-auth';
import { StreamableHTTPTransport } from '@hono/mcp';
import { z } from 'zod';
import { mcpServer } from '../lib/mcp';
import { zodValidator } from '../middleware/zodValidator';
import { dbProvider } from '../middleware/dbProvider';
import * as schemas from '../db/schema';
import { eq } from 'drizzle-orm';
import { getSession } from '../lib/auth';
import { setSignedCookie } from 'hono/cookie';

const ZTokenBody = z.object({
  grant_type: z.string(),
  code: z.string(),
  redirect_uri: z.string(),
  refresh_token: z.string().optional(),
  code_verifier: z.string(),
  client_id: z.string().optional(),
  client_secret: z.string().optional(),
});

const options = {
  codeExpiresIn: 600,
  defaultScope: 'openid',
  accessTokenExpiresIn: 3600,
  refreshTokenExpiresIn: 604800,
  allowPlainCodeChallengeMethod: true,
  loginPage: '', // todo
  scopes: [
    'openid',
    'profile',
    'email',
    'offline_access'
  ],
  requirePKCE: false,
}

const mcp = new Hono()

  .all('/', async (c) => {
    console.log(c.req);
    const transport = new StreamableHTTPTransport();
    await mcpServer.connect(transport);
    return transport.handleRequest(c);
  })

  .get('/authorize', dbProvider, async (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    // todo: if no request, throw invalid_request (request not found)

    const session = await getSession(c);

    const query = c.req.query();

    if (!session) {
      setSignedCookie(c, 'oidc_login_prompt', JSON.stringify(query), SECRET, {
        maxAge: 600,
        path: '/',
        sameSite: 'lax',
      });

      const queryString = c.req.url.split('?')[1];
      return c.redirect(`${options.loginPage}?${queryString}`, 302);
    }

    if (!query.client_id) {
      return c.redirect(`${BASE_URL}/error?error=invalid_client`, 302);
    }

    if (!query.response_type) {
      return c.redirect(`${BASE_URL}/error?error=invalid_request&error_description=respoonse_type is required`, 302);
    }

    const client = await c.var.db
      .select({
        clientId: schemas.OAuthApplication.clientId,
        clientSecret: schemas.OAuthApplication.clientSecret,
        type: schemas.OAuthApplication.type,
        redirectUrls: schemas.OAuthApplication.redirectUrls,
        name: schemas.OAuthApplication.name,
        icon: schemas.OAuthApplication.icon,
        metadata: schemas.OAuthApplication.metadata,
        disabled: schemas.OAuthApplication.disabled,
      })
      .from(schemas.OAuthApplication)
      .where(eq(schemas.OAuthApplication.clientId, query.client_id))
      .limit(1)
      .then(([application]) => {
        if (!application) {
          return null;
        }

        return {
          ...application,
          redirectUrls: application.redirectUrls.split(','),
          metadata: application.metadata ? JSON.parse(application.metadata) : {},
        }
      });

      if (!client) {
        return c.redirect(`${BASE_URL}/error?error=invalid_client`, 302);
      }

      const redirectUri = client.redirectUrls.find((url) => {
        return url = query.redirect_uri;
      });

      if (!query.redirect_uri || !redirectUri) {
        throw new Error(); // bad_request invalid redirect uri
      }

      if (client.disabled) {
        return c.redirect(`${BASE_URL}/error?error=client_disabled`, 302);
      }

      if (query.response_type !== 'code') {
        return c.redirect(`${BASE_URL}/error?error=unsupported_response_type`, 302);
      }

      const requestScopes = query.scope?.split(' ').filter((scope) => scope)
        || options.defaultScope.split(' '); // todo: just make array?

      const invalidScopes = requestScopes.filter((scope) => {
        return !options.scopes.includes(scope);
      });

      if (invalidScopes.length) {
        const description = `Invalid scopes: ${invalidScopes.join(', ')}`;
        return c.redirect(`${query.redirect_uri}/error?error=invalid_scope&error_description=${description}`, 302);
      }

      if (options.requirePKCE && (!query.code_challenge || !query.code_challenge_method)) {
        return c.redirect(`${query.redirect_uri}/error?error=invalid_request&error_description=PKCE is required`, 302);
      }

      if (!query.code_challenge_method) {
        query.code_challenge_method = 'plain';
      }

      if (!['s256', options.allowPlainCodeChallengeMethod ? 'plain' : 's256'].includes(query.code_challenge_method.toLowerCase())) {
        return c.redirect(`${query.redirect_uri}/error?error=invalid_request&error_description=invalid code_challenge method`, 302);
      }

      const code = ''; // todo
      const codeExpiresIn = options.codeExpiresIn * 1000; // todo
      const expiresAt = new Date(Date.now() + codeExpiresIn);

      try {
        await c.var.db
          .insert(schemas.Verification)
          .values({
            identifier: code,
            expiresAt,
            value: JSON.stringify({
              clientId: client.clientId,
              redirectURI: query.redirect_uri,
              scope: requestScopes,
              userId: session.user.id,
              authTime: session.session.createdAt.getTime(),
              requireConsent: query.prompt === 'consent',
              state: query.prompt === 'consent' ? query.state : null,
              codeChallenge: query.code_challenge,
              codeChallengeMethod: query.code_challenge_method,
              nonce: query.nonce,
            }),
          });

      } catch (error) {
        return c.redirect(`${query.redirect_uri}/error?error=server_error&error_description=an error occurred while processing request`, 302);
      }

      const redirectUrl = new URL(redirectUri);
      redirectUrl.searchParams.set('code', code);
      redirectUrl.searchParams.set('state', state);

      // todo: if query.prompt !== consent
      return c.redirect(redirectUrl, 302);
  })

  .get('/get-session', async (c) => {
    const authorization = c.req.header('Authorization');
    if (!authorization) {
      c.header('WWW-Authenticate', 'Bearer');
      return c.json(null);
    }

    const regex = /^Bearer +([A-Za-z0-9._~+/-]+=*) *$/;
    const match = regex.exec(authorization);

    if (!match) {
      c.header('WWW-Authenticate', 'Bearer');
      return c.json(null);
    }

    const accessToken = match[0];

    // find session by access token
    const session = null;
    if (session === null) {
      return c.json(null);
    }

    return c.json(session);

  })

  .get('/jwks', async (c) => {

  })

  .post('/register', dbProvider, async (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    const body = await c.req.json();

    await c.var.db
      .insert(schemas.OAuthApplication)
      .values({
        name: body.client_name,
        icon: body.logo_uri,
        metadata: body.metadata,
        clientId,
        clientSecret,
        redirectUrls,
        type: clientType,
        authenticationScheme,
        disabled: false,
        userId, // from session
      });

    return c.json({
      client_id,
      client_id_issued_at: Math.floor(Date.now() / 1000), // todo: ms
      redirect_uris,
      
    }, 201, {
      'Cache-Control': 'no-store',
      'Pragma': 'no-cache',
    })
  })

  .post(
    '/token',
    zodValidator('form', ZTokenBody),
    dbProvider,
    async (c) => {
      c.header('Access-Control-Allow-Origin', '*');
      c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
      c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      c.header('Access-Control-Max-Age', '86400');

      // throw if no body

      const body = c.req.valid('form');
      // const authorization = parseBasicAuth(c.req.raw);

      let { client_id, client_secret } = body;
      const authorization = c.req.header('Authorization');

      if (!client_id && !client_secret && authorization?.startsWith('Basic')) {

      }
      
      // extract client id + secret from body or auth header

      if (body.grant_type === 'refresh_token') {
        if (!body.refresh_token) {
          throw new Error();
        }

        // get access token with refresh token
        const [token] = await c.var.db
          .select()
          .from(schemas.OAuthAccessToken)
          .where(eq(schemas.OAuthAccessToken.refreshToken, body.refresh_token))
          .limit(1);

        if (!token) {
          throw new Error();
        }
          
        if (client_id !== token.clientId) {
          throw new Error();
        }

        // todo: compare millis
        if (token.refreshTokenExpiresAt <= new Date()) {
          throw new Error();
        }

        // generate access token
        await c.var.db
          .insert(schemas.OAuthAccessToken)
          .values({
            accessToken,
            accessTokenExpiresAt,
            refreshToken,
            refreshTokenExpiresAt,
            clientId: client_id,
            userId: token.userId,
            scopes: token.scopes,
          });
      

        return c.json({
          access_token,
          token_type: 'bearer',
          expires_in,
          refresh_token,
          scope,
        })
      }

      if (!body.code) {
        // throw
      }

      if (options.requirePKCE && !body.code_verifier) {
        // throw
      }

      const [verification] = await c.var.db
        .select()
        .from(schemas.Verification)
        .where(eq(schemas.Verification.identifier, body.code))
        .limit(1);

      if (!verification) {
        // throw
      }

      // todo: millis
      if (verification.expiresAt < new Date()) {
        // throw
      }

      await c.var.db
        .delete(schemas.Verification)
        .where(eq(schemas.Verification.id, verification.id));

      if (!client_id) {
        // throw
      }

      if (!grant_type) {
        // throw
      }

      if (grant_type !== 'authorization_code') {
        // throw
      }

      if (!redirect_uri) {
        // throw
      }

      const client = await c.var.db
        .select({
          clientId: schemas.OAuthApplication.clientId,
          clientSecret: schemas.OAuthApplication.clientSecret,
          type: schemas.OAuthApplication.type,
          redirectUrls: schemas.OAuthApplication.redirectUrls,
          name: schemas.OAuthApplication.name,
          icon: schemas.OAuthApplication.icon,
          metadata: schemas.OAuthApplication.metadata,
          disabled: schemas.OAuthApplication.disabled,
        })
        .from(schemas.OAuthApplication)
        .where(eq(schemas.OAuthApplication.clientId, query.client_id))
        .limit(1)
        .then(([application]) => {
          if (!application) {
            return null;
          }

          return {
            ...application,
            redirectUrls: application.redirectUrls.split(','),
            metadata: application.metadata ? JSON.parse(application.metadata) : {},
          }
        });

      if (!client) {
        throw new Error();
      }

      if (client.disabled) {
        throw new Error();
      }

      if (client.type === 'public') {
        if (!code_verifier) {
          // throw
        }

        // pkce validation happens later
      } else {
        if (!client_secret) {
          // throw
        }

        const isValid = client_secret === client.clientSecret;
        if (!isValid) {
          // throw
        }

        const value = JSON.parse(verification.value);

        if (value.clientId !== client_id) {
          // throw
        }

        if (value.redirectUri !== redirect_uri) {
          // throw
        }

        if (value.codeChallenge !== code_verifier) {
          // throw
        }

        // for users only?
      }
    },
  )

  .get('/userinfo', async (c) => {

  })

export default mcp
