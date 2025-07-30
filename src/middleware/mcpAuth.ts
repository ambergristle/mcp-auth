import { createMiddleware } from 'hono/factory';
import { AccessTokens } from '../db/schema';
import { eq } from 'drizzle-orm';
import { DatabaseClient } from '../db/types';

// todo: resource identifier
// https://www.rfc-editor.org/rfc/rfc8707.html

type AuthorizationOptions = {
  requiredScopes: string[];
}

type AuthEnv = {
  Variables: {
    db: DatabaseClient;
  }
}

export const mcpAuth = ({
  requiredScopes
}: AuthorizationOptions) => {
  return createMiddleware<AuthEnv>(async (c, next) => {
    
    try {
      const authorization = c.req.header('Authorization');
      if (!authorization) {
        throw new Error('missing authorization header');
      }

      const [type, token] = authorization.split(' ');
      if (type.toLowerCase() !== 'bearer' || !token) {
        throw new Error('invalid authorization header format');
      }

      const info = await c.var.db
        .select({
          clientId: AccessTokens.clientId,
          token: AccessTokens.accessToken,
          expiresAt: AccessTokens.accessTokenExpiresAt,
          scopes: AccessTokens.scope,
        })
        .from(AccessTokens)
        .where(eq(AccessTokens.accessToken, token))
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

      // c.set()

      await next();

    } catch (error) {
      // insufficient_scope
      // invalid_token

      // get base url
      // get session from headers?

      // if invalid token error or insufficient scope error, www header
      // `Bearer error="${error.errorCode}", error_description="${error.message}", resource_metadata="${resourceMetadataUrl}"`
      const wwwAuthenticateValue = `Bearer resource_metadata=${baseURL}/api/auth/.well-known/oauth-authorization-server`;
      // 401

      // else if server error
      // 500

      // else if oauth error
      // 400

      // else, return new server error

      // return c.json({
      //   jsonrpc: '2.0',
      //   id: null,
      //   error: {
      //     code: -32000,
      //     message: 'Unauthorized: Authentication required',
      //     'www-authenticate': wwwAuthenticateValue,
      //   }
      // }, 401, {
      //   "WWW-Authenticate": wwwAuthenticateValue,
      // });
    }

  });
};