import { decodeBase64 } from '@oslojs/encoding';
import { createMiddleware } from 'hono/factory'
import { ZCredentials } from '../../../dtos';
import { TokenError } from '../errors';
import { AuthClient } from '../types';
import { AuthenticateProvider, ProviderAdapter } from '../provider';

export type AuthenticationEnv = {
  Variables: {
    client: AuthClient & { authenticated?: boolean } | null;
  }
}

type AuthenticateMiddlewareOptions = {
  adapter: ProviderAdapter<AuthenticateProvider>;
}

export const authenticate = ({
  adapter,
}: AuthenticateMiddlewareOptions) => {
  return createMiddleware<AuthenticationEnv>(async (c, next) => {
    try {
      const provider = typeof adapter === 'function'
        ? adapter(c)
        : adapter;

      c.set('client', null);

      const body = await c.req.parseBody();

      const result = ZCredentials.safeParse(body);
      if (!result.success) {
        throw new TokenError({
          code: 'invalid_request',
        });
      }

      let { client_id: clientId, client_secret: clientSecret } = result.data;

      // If authorization header set, try to parse credentials
      const authorizationHeader = c.req.header('Authorization');
      if (authorizationHeader) {
        if (clientSecret) {
          throw new TokenError({
            code: 'invalid_request',
            description: 'multiple credentials included',
            header: true,
          });
        }

        if (!authorizationHeader.startsWith('Basic ')) {
          throw new TokenError({
            code: 'invalid_client',
            description: 'invalid header format',
            header: true,
          });
        }

        const encoded = authorizationHeader.replace('Basic ', '');
        const decoded = new TextDecoder().decode(decodeBase64(encoded));

        [clientId, clientSecret] = decoded.split(':');

        if (!clientId || !clientSecret) {
          throw new TokenError({
            code: 'invalid_client',
            description: 'invalid header format',
            header: true,
          });
        }
      }

      // Authentication was not attempted
      if (!clientId) {
        return await next();
      }
      

      const client = await provider.getClientCredentials(clientId);
      if (!client) {
        throw new TokenError({
          code: 'invalid_client',
          description: 'invalid client_id',
        });
      }

      if (!clientSecret) {
        if (client.authMethod === 'none') {
          c.set('client', client)
          return await next();
        }

        throw new TokenError({
          code: 'invalid_client',
          description: 'authentication required',
        });
      }

      const invalidMethod = (client.authMethod.endsWith('basic') && !authorizationHeader)
        || (client.authMethod.endsWith('post') && !!authorizationHeader)
        || client.authMethod === 'none';

      if (invalidMethod) {
        throw new TokenError({
          code: 'invalid_client',
          description: 'invalid authentication scheme',
          header: client.authMethod.endsWith('basic'),
        });
      }

      if (clientSecret !== client.clientSecret) {
        throw new TokenError({
          code: 'invalid_client',
          description: 'invalid client_secret',
          header: !!authorizationHeader,
        });
      }

      c.set('client', {
        ...client,
        authenticated: true,
      });
    } catch (error) {
      if (error instanceof TokenError) {
        return error.json(c)
      }

      return TokenError.json(c, {
        code: 'server_error',
      })
    }

    await next();
  });
}
