import type { Context } from 'hono'
import { AuthenticateProvider, AuthorizeProvider, AuthProvider, RegisterProvider, TokenProvider } from '../lib/mcp-auth/provider'
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';
import { eq } from 'drizzle-orm';
import { OAuthGrantType } from '../lib/mcp-auth/types';

type ProviderContext = Context<{
  Variables: {
    db: LibSQLDatabase;
  }
}> 

export const authorizationProvider = (c: ProviderContext): AuthProvider => {
  return {
    verifyAccessToken: async (token, requiredScopes: string[]) => {
      const info = await c.var.db
        .select({
          clientId: schema.Tokens.clientId,
          token: schema.Tokens.accessToken,
          expiresAt: schema.Tokens.accessTokenExpiresAt,
          scopes: schema.Tokens.scope,
        })
        .from(schema.Tokens)
        .where(eq(schema.Tokens.accessToken, token))
        .limit(1)
        .then(([result]) => {
          if (!result) {
            return null;
          }
          return {
            ...result,
            scopes: result.scopes.split(' '),
          };
        });

      if (!info) {
        throw new Error('invalid access token');
      }

      if (requiredScopes.length) {
        const hasAllScopes = requiredScopes.every((scope) => {
          return info.scopes.includes(scope);
        });

        if (!hasAllScopes) {
          throw new Error('insufficient scopes');
        }
      }

      if (typeof info.expiresAt !== 'number' || isNaN(info.expiresAt)) {
        throw new Error('token missing expiration time');
      }

      if (info.expiresAt < Date.now() / 1000) {
        throw new Error('token has expired');
      }
    }
  }
}

export const authenticateProvider = (c: ProviderContext): AuthenticateProvider => {
  return {
    getClientCredentials: async (clientId) => {
      return await c.var.db
        .select({
          clientId: schema.Clients.clientId,
          scopes: schema.Clients.scope,
          authMethod: schema.Clients.authMethod,
          clientSecret: schema.Clients.clientSecret,
        })
        .from(schema.Clients)
        .where(eq(schema.Clients.clientId, clientId))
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
          clientId: schema.Clients.clientId,
          grantTypes: schema.Clients.grantTypes,
          redirectUris: schema.Clients.redirectUris,
          scopes: schema.Clients.scope,
        })
        .from(schema.Clients)
        .where(eq(schema.Clients.clientId, clientId))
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
        .insert(schema.AuthorizationGrants)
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
        .insert(schema.Clients)
        .values({
          clientId: clientMetadata.client_id,
          scope: clientMetadata.scope ?? '',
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
          id: schema.AuthorizationGrants.id,
          clientId: schema.AuthorizationGrants.clientId,
          redirectUri: schema.AuthorizationGrants.redirectUri,
          scopes: schema.AuthorizationGrants.scope,
          code: schema.AuthorizationGrants.code,
          codeChallenge: schema.AuthorizationGrants.codeChallenge,
          codeChallengeMethod: schema.AuthorizationGrants.codeChallengeMethod,
          expiresAt: schema.AuthorizationGrants.expiresAt,
          exchanged: schema.AuthorizationGrants.exchanged,
        })
        .from(schema.AuthorizationGrants)
        .where(eq(schema.AuthorizationGrants.code, authorizationCode))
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
    getTokens: async (refreshToken) => {

    },
    invalidateTokens: async (authGrantId: string) => {
      await c.var.db
        .update(schema.AccessTokens)
        .set({ revoked: true })
        .where(eq(schema.AccessTokens.authGrantId, authGrantId))
    },
    exchangeAuthorizationCode: async (tokenData) => {
      const scope = tokenData.scopes.join(' ');

      const accessToken = '';
      const refreshToken = '';
    
      await c.var.db
        .insert(schema.RefreshTokens)
        .values({
          clientId,
          clientType,
          authGrantId,
          scope,
          token: refreshToken,
        });

      await c.var.db
        .insert(schema.AccessTokens)
        .values({
          clientId,
          authGrantId,
          scope,
          token: accessToken,
        });

      return { accessToken, refreshToken };
    },
    exchangeCredentials: async (tokenData) => {
      const accessToken = '';
      const accessTokenExpiresAt = 0;

      await c.var.db
        .insert(schema.AccessTokens)
        .values({
          clientId: tokenData.clientId,
          scope: tokenData.scopes.join(' '),
          token: accessToken,
          expiresAt: accessTokenExpiresAt,
        });

      return { accessToken };
    },
    exchangeRefreshToken: async (tokenData) => {
      const {
        clientId,
        authGrantId,
        scopes,
        refreshToken: old,
      } = tokenData;

      const accessToken = '';
      const refreshToken = '';

      await c.var.db
        .update(schema.Tokens)
        .set({
          refreshTokenExchanged: true,
        })
        .where(eq(schema.Tokens.refreshToken, old))

      await c.var.db
        .insert(schema.Tokens)
        .values({
          clientId,
          authGrantId,
          scope: scopes.join(' '),
          accessToken,
          accessTokenExpiresAt: new Date(0),
          refreshToken,
          refreshTokenExpiresAt: new Date(0),
        });

      return { accessToken, refreshToken };
    },
  }
}