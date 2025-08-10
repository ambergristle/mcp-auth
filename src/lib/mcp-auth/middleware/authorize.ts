import { MiddlewareHandler } from 'hono';
import { AuthProvider, ProviderAdapter } from '../provider.js';

// todo: resource identifier
// https://www.rfc-editor.org/rfc/rfc8707.html

type AuthorizeMiddlewareOptions = {
  adapter: ProviderAdapter<AuthProvider>;
  requiredScopes?: string[];
}

export const authorize = ({
  adapter,
  requiredScopes,
}: AuthorizeMiddlewareOptions): MiddlewareHandler => {
  return async (c, next) => {
    const provider = typeof adapter === 'function'
      ? adapter(c)
      : adapter;

    try {
      const authorizationHeader = c.req.header('Authorization');
      if (!authorizationHeader) {
        throw new Error('missing auth header');
      }

      if (!authorizationHeader.startsWith('Bearer ')) {
        throw new Error('invalid header format');
      }

      const token = authorizationHeader.replace('Bearer ', '');
      if (!token) {
        throw new Error('invalid header format');
      }

      const authInfo = await provider.verifyAccessToken(token);
      
      if (requiredScopes?.length) {
        const hasRequiredScopes = requiredScopes.every((scope) => {
          return authInfo.scopes.includes(scope);
        });

        if (!hasRequiredScopes) {
          throw new Error('insufficient scope');
        }
      }

      if (authInfo.expiresAt < Date.now()) {
        throw new Error('expired token');
      }

      c.set('authInfo', authInfo);
    } catch (error) {
      if (error instanceof Error) {
        c.header('WWW-Authenticate');
        // `Bearer error="${error.errorCode}", error_description="${error.message}", resource_metadata="${resourceMetadataUrl}"`
        // discriminate on error type
        // insufficient_scope
        // invalid_token
        // if invalid token error or insufficient scope error, www header, 401
        // else if server error 500
        // else if oauth error 400
      }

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

    await next();
  }
}
