import type { Context } from 'hono'
import { AuthenticateProvider, AuthorizeProvider, AuthProvider, RegisterProvider, TokenProvider } from '../lib/mcp-auth/provider'
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import { Clients, AuthorizationGrants, AccessTokens, RefreshTokens } from './schema';
import { eq } from 'drizzle-orm';
import { OAuthGrantType } from '../lib/mcp-auth/types';
import { config } from '../lib/mcp-auth/config';

type ProviderContext = Context<{
  Variables: {
    db: LibSQLDatabase;
  }
}> 

// export const authorizationProvider = (c: ProviderContext): AuthProvider => {
//   return {
//     verifyAccessToken: async (token, requiredScopes: string[]) => {
//       const info = await c.var.db
//         .select({
//           clientId: Tokens.clientId,
//           token: Tokens.accessToken,
//           expiresAt: Tokens.accessTokenExpiresAt,
//           scopes: Tokens.scope,
//         })
//         .from(Tokens)
//         .where(eq(Tokens.accessToken, token))
//         .limit(1)
//         .then(([result]) => {
//           if (!result) {
//             return null;
//           }
//           return {
//             ...result,
//             scopes: result.scopes.split(' '),
//           };
//         });

//       if (!info) {
//         throw new Error('invalid access token');
//       }

//       if (requiredScopes.length) {
//         const hasAllScopes = requiredScopes.every((scope) => {
//           return info.scopes.includes(scope);
//         });

//         if (!hasAllScopes) {
//           throw new Error('insufficient scopes');
//         }
//       }

//       if (typeof info.expiresAt !== 'number' || isNaN(info.expiresAt)) {
//         throw new Error('token missing expiration time');
//       }

//       if (info.expiresAt < Date.now() / 1000) {
//         throw new Error('token has expired');
//       }
//     }
//   }
// }

export const authenticateProvider = (c: ProviderContext): AuthenticateProvider => {
  return {
    getClientCredentials: async (clientId) => {
      return await c.var.db
        .select({
          clientId: Clients.clientId,
          scopes: Clients.scope,
          authMethod: Clients.authMethod,
          clientSecret: Clients.clientSecret,
        })
        .from(Clients)
        .where(eq(Clients.clientId, clientId))
        .limit(1)
        .then(([result]) => {
          if (!result) {
            return null;
          }

          return {
            ...result,
            clientSecret: result.clientSecret ?? undefined,
            scopes: result.scopes.split(' '),
          }
        });
    }
  }
}

export const authorizeProvider = (c: ProviderContext): AuthorizeProvider => {
  return {
    getClient: async (clientId) => {
      return await c.var.db
        .select({
          clientId: Clients.clientId,
          grantTypes: Clients.grantTypes,
          redirectUris: Clients.redirectUris,
          scopes: Clients.scope,
        })
        .from(Clients)
        .where(eq(Clients.clientId, clientId))
        .limit(1)
        .then(([result]) => {
          if (!result) {
            return null;
          }

          return {
            ...result,
            grantTypes: result.grantTypes.split(',') as OAuthGrantType[],
            redirectUris: result.redirectUris?.split(' '),
            scopes: result.scopes.split(' '),
          }
        });
    },
    createAuthorizationGrant: async (authorizationGrant) => {
      await c.var.db
        .insert(AuthorizationGrants)
        .values({
          clientId: authorizationGrant.clientId,
          redirectUri: authorizationGrant.redirectUri,
          scope: authorizationGrant.scopes.join(' '),
          code: authorizationGrant.code,
          codeChallenge: authorizationGrant.codeChallenge,
          codeChallengeMethod: authorizationGrant.codeChallengeMethod,
          expiresAt: authorizationGrant.expiresAt,
        })
    }
  }
}

export const registerProvider = (c: ProviderContext): RegisterProvider => {
  return {
    registerClient: async (clientMetadata) => {
      const grant_types = clientMetadata.grant_types ?? ['authorization_code'];

      await c.var.db
        .insert(Clients)
        .values({
          clientId: clientMetadata.client_id,
          scope: clientMetadata.scope,
          grantTypes: grant_types.join(','),
          redirectUris: clientMetadata.redirect_uris?.join(','),
          authMethod: clientMetadata.token_endpoint_auth_method ?? 'client_secret_basic',
          clientSecret: clientMetadata.client_secret,
          clientSecretExpiresAt: clientMetadata.client_secret_expires_at,
          metadata: JSON.stringify(clientMetadata),
        });

      return clientMetadata;
    }
  }
}

export const tokenProvider = (c: ProviderContext): TokenProvider => {
  return {
    getAuthorizationGrant: async (authorizationCode) => {
      return await c.var.db
        .select({
          id: AuthorizationGrants.id,
          clientId: AuthorizationGrants.clientId,
          redirectUri: AuthorizationGrants.redirectUri,
          scopes: AuthorizationGrants.scope,
          code: AuthorizationGrants.code,
          codeChallenge: AuthorizationGrants.codeChallenge,
          codeChallengeMethod: AuthorizationGrants.codeChallengeMethod,
          expiresAt: AuthorizationGrants.expiresAt,
          exchanged: AuthorizationGrants.exchanged,
        })
        .from(AuthorizationGrants)
        .where(eq(AuthorizationGrants.code, authorizationCode))
        .limit(1)
        .then(([result]) => {
          if (!result) {
            return null;
          }

          return {
            ...result,
            exchanged: result.exchanged ?? false,
            scopes: result.scopes.split(' '),
          }
        })
    },
    invalidateAuthorizationGrant: async (id) => {
      await c.var.db
        .update(AuthorizationGrants)
        .set({ exchanged: true })
        .where(eq(AuthorizationGrants.id, id));
    },
    getRefreshToken: async (refreshToken) => {
      return c.var.db
        .select({
          clientId: RefreshTokens.clientId,
          clientType: Clients.authMethod,
          authGrantId: RefreshTokens.authGrantId,
          grantScopes: RefreshTokens.grantScope,
          scopes: RefreshTokens.scope,
          token: RefreshTokens.token,
          state: RefreshTokens.state,
          expiresAt: RefreshTokens.expiresAt,
        })
        .from(RefreshTokens)
        .innerJoin(Clients, eq(RefreshTokens.clientId, Clients.clientId))
        .where(eq(RefreshTokens.token, refreshToken))
        .limit(1)
        .then(([result]) => {
          if (!result) {
            return null;
          }

          return {
            ...result,
            clientType: result.clientType === 'none' ? 'public' : 'confidential',
            grantScopes: result.grantScopes.split(' '),
            scopes: result.scopes.split(' '),
          };
        });
    },
    invalidateGrantTokens: async (authGrantId: string) => {
      await c.var.db.batch([
        c.var.db
          .update(AccessTokens)
          .set({ state: 'revoked' })
          .where(eq(AccessTokens.authGrantId, authGrantId)),
        c.var.db
          .update(RefreshTokens)
          .set({ state: 'revoked' })
          .where(eq(RefreshTokens.authGrantId, authGrantId))
      ]);
    },
    exchangeAuthorizationCode: async (data) => {
      const { clientId, authGrantId, scopes } = data;

      const scope = scopes.join(' ');

      const accessToken = '';
      const refreshToken = '';

      await c.var.db.batch([
        c.var.db
          .insert(RefreshTokens)
          .values({
            clientId,
            authGrantId,
            grantScope: scope,
            scope,
            token: refreshToken,
            expiresAt: Date.now() + config.refreshTokenExpiresIn,
            state: 'valid',
          }),
          c.var.db
            .insert(AccessTokens)
            .values({
              clientId,
              authGrantId,
              scope,
              token: accessToken,
              expiresAt: Date.now() + config.accessTokenExpiresIn,
              state: 'valid',
            }),
      ]);

      return { accessToken, refreshToken };
    },
    exchangeCredentials: async ({ clientId, scopes }) => {
      const accessToken = '';

      await c.var.db
        .insert(AccessTokens)
        .values({
          clientId,
          scope: scopes.join(' '),
          token: accessToken,
          expiresAt: Date.now() + config.accessTokenExpiresIn,
          state: 'valid',
        });

      return { accessToken };
    },
    exchangeRefreshToken: async (tokenData) => {
      const {
        token,
        clientId,
        authGrantId,
        grantScopes,
        scopes,
      } = tokenData;

      const scope = scopes.join(' ');

      const accessToken = '';
      const refreshToken = '';

      await c.var.db.batch([
        c.var.db
          .insert(RefreshTokens)
          .values({
            clientId,
            authGrantId,
            grantScope: grantScopes.join(' '),
            scope,
            token: refreshToken,
            expiresAt: Date.now() + config.refreshTokenExpiresIn,
            state: 'valid',
          }),
          c.var.db
            .insert(AccessTokens)
            .values({
              clientId,
              authGrantId,
              scope,
              token: accessToken,
              expiresAt: Date.now() + config.accessTokenExpiresIn,
              state: 'valid',
            }),
          c.var.db
            .update(RefreshTokens)
            .set({ state: 'rotated' })
            .where(eq(RefreshTokens.token, token))
      ]);

      return { accessToken, refreshToken };
    },
  }
}