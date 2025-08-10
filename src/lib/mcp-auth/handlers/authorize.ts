import type { Handler } from 'hono'
import { AuthorizeProvider, ProviderAdapter } from '../provider'
import { ZAuthorizationRequestClientParams, ZAuthorizationRequestParams } from '../../../dtos';
import { AuthorizationError } from '../errors';
import { generateSecureRandomString } from '../utils';
import { config } from '../config';
import { ClientGrantInfo } from '../types';

type AuthorizeHandlerOptions = {
  adapter: ProviderAdapter<AuthorizeProvider>;
}

export const handleAuthorize = ({
  adapter
}: AuthorizeHandlerOptions): Handler => {
  return async (c) => {
    const provider = typeof adapter === 'function'
        ? adapter(c)
        : adapter;

    const data = c.req.method === 'GET'
      ? c.req.query()
      : await c.req.parseBody();

    // check if includes nonce
    console.log(data);

    let clientId: string;
    let redirectUri: string | undefined;
    let client: ClientGrantInfo | null;

    try {
      const result = ZAuthorizationRequestClientParams.safeParse(data);
      if (!result.success) {
        throw new AuthorizationError(config.errorUrl, {
          code: 'invalid_request',
          description
        });
      }

      ({ client_id: clientId, redirect_uri: redirectUri } = result.data);

      client = await provider.getClient(clientId);
      if (!client) {
        throw new AuthorizationError(config.errorUrl, {
          code: 'invalid_request',
          description: 'client not found',
        });
      }

      // if (client.isDisabled) {
      //   throw new AuthorizationError(config.errorUrl, {
      //     code: 'access_denied',
      //     description: 'client disabled',
      //   });
      // }

      if (!client.redirectUris) {
        throw new AuthorizationError(config.errorUrl, {
          code: 'unauthorized_client',
        })
      }

      if (!redirectUri) {
        if (client.redirectUris.length > 1) {
          throw new AuthorizationError(config.errorUrl, {
            code: 'invalid_request',
            description: 'redirect_uri is required',
          });
        }

        redirectUri = client.redirectUris[0];
      } else if (!client.redirectUris.includes(redirectUri)) {
        throw new AuthorizationError(config.errorUrl, {
          code: 'invalid_request',
          description: 'invalid redirect_uri',
        });
      }

    } catch (cause) {
      if (cause instanceof AuthorizationError) {
        return cause.redirect(c);
      }

      return AuthorizationError.redirect(c, config.errorUrl, {
        code: 'server_error',
      });
    }

    try {
      const result = ZAuthorizationRequestParams.safeParse(data);
      if (!result.success) {
        throw new AuthorizationError(redirectUri, {
          code: 'invalid_request',
          description
        });
      }

      const {
        code_challenge,
        code_challenge_method,
        scope,
        state,
      } = result.data;

      const requestScopes = scope?.split(' ').filter((scope) => scope);
      const invalidScopes = requestScopes?.filter((scope) => {
        return !client.scopes.includes(scope);
      });

      if (invalidScopes?.length) {
        throw new AuthorizationError(redirectUri, {
          code: 'invalid_scope',
          description: `invalid scopes: ${invalidScopes.join(', ')}`,
          state,
        })
      }

      const authorizationCode = generateSecureRandomString(32);
      const expiresAt = Date.now() + config.authCodeExpiresIn;

      await provider.createAuthorizationGrant({
        id: generateSecureRandomString(32),
        clientId,
        redirectUri,
        scopes: requestScopes ?? client.scopes,
        code: authorizationCode,
        codeChallenge: code_challenge,
        codeChallengeMethod: code_challenge_method,
        expiresAt,
        exchanged: false,
        // userId: session.user.id,
        // authTime: session.session.createdAt.getTime(),
        // nonce: query.nonce,
      });

      const redirectUriWithCode = new URL(redirectUri);
      redirectUriWithCode.searchParams.set('code', authorizationCode);

      if (state) {
        redirectUriWithCode.searchParams.set('state', state);
      }

      return c.redirect(redirectUriWithCode, 302);

    } catch (cause) {
      if (cause instanceof AuthorizationError) {
        return cause.redirect(c);
      }

      return AuthorizationError.redirect(c, config.errorUrl, {
        code: 'server_error'
      })
    }
  }
}