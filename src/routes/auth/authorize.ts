import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { $ZodRawIssue } from 'zod/v4/core/errors';
import { Client as _Client, Clients, VerificationCodes } from '../../db/schema';
import { generateSecureRandomString } from '../../lib/auth';
import { AuthorizationError } from '../../lib/errors';
import { dbProvider } from '../../middleware/dbProvider';
import { config } from '../../lib/oauth/config';

interface Client extends Omit<_Client, 'redirectUris' | 'metadata'> {
  redirectUris: string[];
  metadata?: Record<string, any>;
}

const requiredOrInvalid = (issue: $ZodRawIssue) => {
  return !issue.input
    ? `${issue.path} is required`
    : `invalid ${issue.path}`;
}

const ZClientAuthorizationParams = z.object({
  client_id: z.string({
    error: requiredOrInvalid
  }),
  // https://datatracker.ietf.org/doc/html/rfc3986#section-6.2.1
  redirect_uri: z
    .string({
      error: 'invalid redirect_uri'
    })
    .refine((uri) => URL.canParse(uri), {
      error: 'redirect_uri must be absolute',
    })
    .refine((uri) => uri.startsWith('https'), {
      error: 'redirect_uri must use https',
    })
    .refine((uri) => !uri.includes('#'), {
      error: 'redirect_uri cannot include fragment',
    })
    .optional(),
});

const ZAuthorizationRequestParams = z.object({
  // todo: handle exposure to openapi
  response_type: z.enum(['code', 'token']),
  // todo: optional?
  code_challenge: z.string({ error: requiredOrInvalid }),
  // todo: could be 'plain'; make customizable?
  code_challenge_method: z.literal('S256', { error: requiredOrInvalid }),
  scope: z.string({ error: 'invalid scope' }).optional(),
  // todo: require?
  state: z.string({ error: 'invalid state' }).optional(),
});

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
          description: result.error.issues.map(({ message }) => message).join(', '),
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
          description: result.error.issues.map(({ message }) => message).join(', '),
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