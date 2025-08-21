import type { Handler } from 'hono'
import { ZTokenRequestParams } from '../../../dtos';
import { TokenError } from '../errors';
import { hashCodeVerifier } from '../utils';
import { AuthenticationEnv } from '../middleware/authenticate';
import { ProviderAdapter, TokenProvider } from '../provider';
import { config } from '../config';

type TokenHandlerOptions = {
  adapter: ProviderAdapter<TokenProvider>;
}

export const handleToken = ({
  adapter
}: TokenHandlerOptions): Handler<AuthenticationEnv> => {
  return async (c) => {
    const provider = typeof adapter === 'function'
        ? adapter(c)
        : adapter;

    try {
      const { client } = c.var;
  
      const result = ZTokenRequestParams.safeParse(await c.req.parseBody());
      if (!result.success) {
        throw new TokenError({
          code: 'invalid_request',
          description: JSON.stringify(result.error, null, 2),
        });
      }
  
      let accessToken: string;
      let refreshToken: string | undefined = undefined;
      let scopes: string[];
  
      switch (result.data.grant_type) {
        case 'authorization_code': {
          // required for grant_type
          // also ensures client type has been checked
          if (!client) {
            throw new TokenError({
              code: 'invalid_client',
              description: 'client_id is required',
            });
          }
  
          const {
            code,
            code_verifier,
            redirect_uri,
            scope,
          } = result.data;
  
          const authorizationGrant = await provider.getAuthorizationGrant(code);
  
          if (!authorizationGrant) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'invalid code',
            });
          }
  
          // client_id must equal that bound to authorization code
          if (client.clientId !== authorizationGrant.clientId) {
            throw new TokenError({
              code: 'invalid_client',
              description: 'invalid client_id',
            });
          }

          if (authorizationGrant.expiresAt <= Date.now()) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'expired grant',
            });
          }
  
          // redirect_uri, if provided, must match that used for /authorize request
          if (redirect_uri && redirect_uri !== authorizationGrant.redirectUri) {
            throw new TokenError({
              code: 'invalid_client',
              description: 'invalid redirect_uri',
            });
          }
  
          // narrower scope can be requested, default to granted scopes
          scopes = scope
            ? validateScopes(scope, authorizationGrant.scopes)
            : authorizationGrant.scopes;
  
          // S256 challenge_method required by implementation
          const challenge = await hashCodeVerifier(code_verifier);
          if (challenge !== authorizationGrant.codeChallenge) {
            throw new TokenError({
              code: 'invalid_request',
              description: 'invalid code_verifier',
            });
          }

          // tokens should be revoked for reused auth codes
          // only if rest of request is valid
          if (authorizationGrant.exchanged) {
            await provider.invalidateGrantTokens(authorizationGrant.id);
            
            throw new TokenError({
              code: 'invalid_grant',
              description: 'grant has already been exchanged',
            });
          }
  
          // todo: do earlier? or in exchange?
          // https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-7.5.3
          await provider.invalidateAuthorizationGrant(authorizationGrant.id);
  
          ({ accessToken, refreshToken } = await provider.exchangeAuthorizationCode({
            clientId: client.clientId,
            // userId: authorizationGrant.userId,
            scopes,
            authGrantId: authorizationGrant.id,
          }));
  
          break;
        }
  
        case 'client_credentials': {
          const { scope } = result.data;
  
          if (!client?.authenticated) {
            throw new TokenError({
              code: 'invalid_client',
              description: 'missing credentials',
            });
          }
  
          // narrower scope can be requested, default to registered scopes
          scopes = scope
            ? validateScopes(scope, client.scopes)
            : client.scopes;
  
          ({ accessToken } = await provider.exchangeCredentials({
            clientId: client.clientId,
            // userId: client.userId,
            scopes,
          }));
  
          break;
        }
      
        case 'refresh_token': {
          const { refresh_token, scope } = result.data;
  
          const tokens = await provider.getRefreshToken(refresh_token)
  
          if (!tokens) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'invalid refresh_token',
            });
          }

          if (client) {
            // client_id was available; client either authenticated or know to be 'public'
            if (client.clientId !== tokens.clientId) {
              throw new TokenError({
                code: 'invalid_grant',
              });
            }
            // no client_id in request, verify that client is public
          } else if (tokens.clientType === 'confidential') {
            throw new TokenError({
              code: 'invalid_grant',
            });
          }
  
          // either rotated or revoked
          if (tokens.state !== 'valid') {
            await provider.invalidateGrantTokens(tokens.authGrantId);

            throw new TokenError({
              code: 'invalid_grant',
              description: 'invalid refresh_token',
            });
          }
  
          if (tokens.expiresAt < Date.now()) {
            throw new TokenError({
              code: 'invalid_grant',
              description: 'refresh_token expired',
            });
          }
  
          scopes = scope
            ? validateScopes(scope, tokens.grantScopes)
            : tokens.grantScopes;

          // rotation is only strictly necessary if no auth
          ({ accessToken, refreshToken } = await provider.exchangeRefreshToken({
            token: tokens.token,
            clientId: tokens.clientId,
            // userId: tokens.userId,
            authGrantId: tokens.authGrantId,
            grantScopes: tokens.grantScopes,
            scopes,
          }));
  
          break;
        }
  
        default: {
          throw new TokenError({
            code: 'unsupported_grant_type',
          });
        }
      }
  
      return c.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: Math.floor(config.accessTokenExpiresIn / 1000),
        ...(refreshToken && {
          refresh_token: refreshToken,
        }),
        scope: scopes.join(' '),
      }, 200, {
        'Cache-Control': 'no-store',
        'Pragma': 'no-cache',
      });
  
    } catch (error) {    
      if (error instanceof TokenError) {
        return error.json(c);
      }
  
      return TokenError.json(c, {
        code: 'server_error',
      })
    }
  }
}

const validateScopes = (requested: string, granted: string[]) => {
  const requestedScopes = requested.split(' ');

  const invalidScopes: string[] = [];
  for (const scope of requestedScopes) {
    if (!granted.includes(scope)) {
      invalidScopes.push(scope);
    }
  }

  if (invalidScopes.length) {
    throw new TokenError({
      code: 'invalid_scope',
      description: `invalid scope(s): ${invalidScopes.join(', ')}`,
    })
  }

  return requestedScopes;
}
