import { createMiddleware } from 'hono/factory';

// todo: resource identifier
// https://www.rfc-editor.org/rfc/rfc8707.html

type AuthorizationOptions = {
  requiredScopes: string[];
}

export const mcpAuth = ({
  requiredScopes
}: AuthorizationOptions) => {
  return createMiddleware(async (c, next) => {
    
    try {
      const authorization = c.req.header('Authorization');
      if (!authorization) {
        throw new Error('missing authorization header');
      }

      const [type, token] = authorization.split(' ');
      if (type.toLowerCase() !== 'bearer' || !token) {
        throw new Error('invalid authorization header format');
      }

      // verify token
      const info: {
        token: string;
        clientId: string;
        scopes: string[];
        expiresAt?: number; // seconds
        // resource?: string/URL
      } = {};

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