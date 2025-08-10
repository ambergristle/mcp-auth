import type { Context, Env, Handler } from 'hono';
import { ZRegistrationRequestParams } from '../../../dtos';
import type { ClientMetadata, ClientRegistrationData, MaybePromise, RegisteredClientMetadata } from '../types';
import { RegistrationError } from '../errors';
import { generateSecureRandomString, validateRedirectUris } from '../utils';
import { config } from '../config';
import { ProviderAdapter, RegisterProvider } from '../provider';

type RegisterHandlerOptions = {
  adapter: ProviderAdapter<RegisterProvider>;
  clientSecretLifetimeSeconds?: number;
  parseSoftwareStatement?: (softwareStatement: string) => MaybePromise<Omit<ClientMetadata, 'software_statement'>>;
}

// todo: register middleware
export const handleRegister = <E extends Env>({
  adapter,
  clientSecretLifetimeSeconds,
  parseSoftwareStatement,
}: RegisterHandlerOptions): Handler<E> => {
  return async (c) => {
    try {
      //
      const provider = typeof adapter === 'function'
        ? adapter(c)
        : adapter;

      // middleware?
      const { session } = await getCurrentSession(c);
      if (!session) {
        // 

        return c.redirect(config.loginPath, 302);
      }
      //

      // parse request data to ensure it meets minimum data type requirements
      // using zod strips unknown keys by default
      const result = ZRegistrationRequestParams.safeParse(await c.req.json());
      if (!result.success) {
        throw new RegistrationError({
          code: 'invalid_client_metadata',
          description
        })
      }

      const clientMetadata = result.data;
      if (clientMetadata.software_statement) {
        // a parser is required to support software statements
        if (!parseSoftwareStatement) {
          throw new RegistrationError({
            code: 'unapproved_software_statement',
            description: 'software statements are not supported',
          });
        }
        
        const secureMetadata = await parseSoftwareStatement(clientMetadata.software_statement);
        // metadata included in a software statement has priority
        Object.assign(clientMetadata, secureMetadata);
      }

      // #region

      const clientType = clientMetadata.token_endpoint_auth_method === 'none'
        ? 'public'
        : 'confidential';

      if (clientMetadata.grant_types.includes('authorization_code')) {
        if (!clientMetadata.response_types.includes('code')) {
          throw new RegistrationError({
            code: 'invalid_client_metadata',
            description: 'the authorization_code grant requires a "code" response_types',
          });
        }

        if (!clientMetadata.redirect_uris || !clientMetadata.redirect_uris.length) {
          throw new RegistrationError({
            code: 'invalid_client_metadata',
            description: 'redirect_uris required for authorization_code grant',
          });
        }

        // redirect_uris must be absolute, secure, and cannot include fragments
        const uriValidation = validateRedirectUris(clientMetadata.redirect_uris)
        if (!uriValidation.ok) {
          throw new RegistrationError({
            code: 'invalid_redirect_uri',
            description: uriValidation.error,
          });
        }
      }

      if (clientMetadata.grant_types.includes('client_credentials') && clientType === 'public') {
        throw new RegistrationError({
          code: 'invalid_client_metadata',
          description: 'public clients cannot use client_credentials grant',
        });
      }

      // todo validate other uris

      if (clientMetadata.jwks_uri && clientMetadata.jwks) {
        throw new RegistrationError({
          code: 'invalid_client_metadata',
          description: 'jwks_uri and jwks cannot both be set',
        });
      }

      // #endregion

      // #region

      let scopes: string[];
      if (!clientMetadata.scope) {
        scopes = config.defaultScopes;
      } else {
        scopes = Array.from(new Set(clientMetadata.scope.split(' ')));

        const unsupportedScopes: string[] = [];
        for (const scope of scopes) {
          if (!config.supportedScopes.includes(scope)) {
            unsupportedScopes.push(scope);
          }
        }

        if (unsupportedScopes.length) {
          throw new RegistrationError({
            code: 'invalid_client_metadata',
            description: `invalid scopes: ${unsupportedScopes.join(', ')}`
          })
        }
      }

      // #endregion

      const client_id = generateSecureRandomString(32);
      const client_id_issued_at = Math.floor(Date.now() / 1000);

      const client_secret = clientType === 'public'
        ? undefined
        : generateSecureRandomString(32);

      const client_secret_expires_at = client_secret && clientSecretLifetimeSeconds
        ? client_id_issued_at + clientSecretLifetimeSeconds
        : 0;

      const registeredMetadata = await provider.registerClient({
        client_id,
        client_id_issued_at,
        ...(client_secret && {
          client_secret,
          client_secret_expires_at,
        }),
        grant_types: Array.from(new Set(clientMetadata.grant_types)),
        response_types: Array.from(new Set(clientMetadata.response_types)),
        scope: scopes.join(' '),
      });

      return c.json<RegisteredClientMetadata>(registeredMetadata, 201, {
        'Cache-Control': 'no-store',
        'Pragma': 'no-cache',
      });
    } catch (error) {
      if (error instanceof RegistrationError) {
        return error.json(c);
      }

      return RegistrationError.json(c, {
        code: 'server_error',
      });
    }
  }
}