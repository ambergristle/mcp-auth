import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { Client as _Client, Clients, VerificationCodes } from '../../db/schema';
import { generateSecureRandomString } from '../../lib/auth';
import { AuthorizationError } from '../../lib/errors';
import { dbProvider } from '../../middleware/dbProvider';
import { config } from '../../lib/oauth/config';
import { joinZodErrors, ZAuthorizationRequestParams, ZClientAuthorizationParams } from '../../lib/oauth/schemas';

interface Client extends Omit<_Client, 'redirectUris' | 'metadata'> {
  redirectUris: string[];
  metadata?: Record<string, any>;
}

const authorize = new Hono()

  .options('/authorize', (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    c.header('Access-Control-Max-Age', '86400');

    return c.body(null);
  })

  .get('/authorize', dbProvider, async (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    c.header('Access-Control-Max-Age', '86400');

    // const session = null;
    // if (!session) {
    //   // set cookie

    //   const queryFromUrl = c.req.url.split('?')[1];
    //   return c.redirect(`/test?${queryFromUrl}`, 302);
    // }

    const query = c.req.query();

    let clientId: string;
    let redirectUri: string | undefined;
    let client: Client | null;

    try {
      const result = ZClientAuthorizationParams.safeParse(query);
      if (!result.success) {
        throw new AuthorizationError(config.baseUrl, {
          code: 'invalid_request',
          description: joinZodErrors(result.error),
        });
      }

      ({ client_id: clientId, redirect_uri: redirectUri } = result.data);

      client = await c.var.db
        .select()
        .from(Clients)
        .where(eq(Clients.clientId, clientId))
        .then(([result]) => {
          if (!result) {
            return null;
          }
          return {
            ...result,
            redirectUris: result.redirectUris.split(','),
            ...(result.metadata && {
              metadata: JSON.parse(result.metadata),
            })
          }
        });

      if (!client) {
        throw new AuthorizationError(config.baseUrl, {
          code: 'invalid_request',
          description: 'client not found',
        });
      }

      if (client.disabled) {
        throw new AuthorizationError(config.baseUrl, {
          code: 'access_denied',
          description: 'client disabled',
        });
      }

      if (!redirectUri) {
        if (client.redirectUris.length > 1) {
          throw new AuthorizationError(config.baseUrl, {
            code: 'invalid_request',
            description: 'redirect_uri is required',
          });
        }

        redirectUri = client.redirectUris[0];
      } else {
        if (!client.redirectUris.includes(redirectUri)) {
          throw new AuthorizationError(config.baseUrl, {
            code: 'invalid_request',
            description: 'invalid redirect_uri',
          });
        }
      }

    } catch (error) {
      if (error instanceof AuthorizationError) {
        return error.redirect(c);
      }

      return AuthorizationError.redirect(c, config.baseUrl, {
        code: 'server_error',
        description: 'something went wrong',
      });
    }


    try {
      const result = ZAuthorizationRequestParams.safeParse(query);
      if (!result.success) {
        throw new AuthorizationError(redirectUri, {
          code: 'invalid_request',
          description: joinZodErrors(result.error),
        });
      }

      const {
        response_type,
        code_challenge,
        code_challenge_method,
        scope,
        state,
      } = result.data;

      if (response_type !== 'code') {
        throw new AuthorizationError(redirectUri, {
          code: 'unsupported_response_type',
        });
      }

      const requestScopes = scope?.split(' ').filter((scope) => scope);

      const allowedScopes = new Set(client.scope?.split(' '));
      const invalidScopes = requestScopes?.filter((scope) => {
        return !allowedScopes.has(scope);
      });

      if (invalidScopes?.length) {
        throw new AuthorizationError(redirectUri, {
          code: 'invalid_scope',
          description: `invalid scopes: ${invalidScopes.join(', ')}`,
          state,
        })
      }

      const authorizationCode = generateSecureRandomString(32);
      const expiresAt = new Date(Date.now() + config.authCodeExpiresInMs);

      await c.var.db
        .insert(VerificationCodes)
        .values({
          id: generateSecureRandomString(32),
          code: authorizationCode,
          expiresAt,
          value: JSON.stringify({
            clientId,
            redirectUri,
            scopes: requestScopes,
            codeChallenge: code_challenge,
            codeChallengeMethod: code_challenge_method,
            // userId: session.user.id,
            // authTime: session.session.createdAt.getTime(),
            // nonce: query.nonce,
            // requireConsent: query.prompt === 'consent',
            // state: query.prompt === 'consent' ? query.state : null, // why conditional?
          }),
        });

      const redirectUriWithCode = new URL(redirectUri);
      redirectUriWithCode.searchParams.set('code', authorizationCode);

      if (state) {
        redirectUriWithCode.searchParams.set('state', state);
      }

      return c.redirect(redirectUriWithCode, 302);

    } catch (error) {
      if (error instanceof AuthorizationError) {
        return error.redirect(c);
      }

      return AuthorizationError.redirect(c, redirectUri, {
        code: 'server_error',
        description: 'something went wrong',
      });
    }

  });

export default authorize;