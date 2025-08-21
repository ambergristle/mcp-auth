import type { Context, Env, Handler } from 'hono';
import { ZRegistrationRequestParams } from '../../../dtos';
import type { ClientMetadata, ClientRegistrationData, MaybePromise, RegisteredClientMetadata } from '../types';
import { RegistrationError } from '../errors';
import { generateSecureRandomString, validateRedirectUris } from '../utils';
import { config } from '../config';
import { ProviderAdapter, RegisterProvider } from '../provider';
import { z } from 'zod'
import { StandardSchemaV1 } from '../standard-schema';

// export const registrationAuth = () => {
//   const provider = typeof adapter === 'function'
//     ? adapter(c)
//     : adapter;

//   // middleware?
//   const { session } = await getCurrentSession(c);
//   if (!session) {
//     // 

//     return c.redirect(config.loginPath, 302);
//   }
// }

type RegisterHandlerOptions = {
  adapter: ProviderAdapter<RegisterProvider>;
  // schema: StandardSchemaV1<z.infer<typeof ZRegistrationRequestParams>>;
  // ids
  clientSecretLifetimeSeconds?: number;
  parseSoftwareStatement?: (softwareStatement: string) => MaybePromise<Omit<ClientMetadata, 'software_statement'>>;
}

// todo: register middleware
export const handleRegister = ({
  adapter,
  // schema,
  clientSecretLifetimeSeconds,
  parseSoftwareStatement,
}: RegisterHandlerOptions): Handler => {
  return async (c) => {
    try {
      const provider = typeof adapter === 'function'
        ? adapter(c)
        : adapter;

      // parse request data to ensure it meets minimum data type requirements
      // using zod strips unknown keys by default
      const result = ZRegistrationRequestParams.safeParse(await c.req.json());
      if (!result.success) {
        throw new RegistrationError({
          code: 'invalid_client_metadata',
          description: JSON.stringify(result.error, null, 2),
        })
      }

      // const result = await schema['~standard'].validate(await c.req.json());
      // if (result.issues) {
      //   throw new RegistrationError({
      //     code: 'invalid_client_metadata',
      //     description
      //   })
      // }

      // #region Request Validation

      const clientMetadata = result.data;
      // const clientMetadata = result.value;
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

      const clientType = clientMetadata.token_endpoint_auth_method === 'none'
        ? 'public'
        : 'confidential';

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

      // #region Validate OAuth Scopes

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
        ...clientMetadata,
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

// const whatever = (redirectUris: string[]) => {

//   const redirectUrls = redirectUris.map((uri) => new URL(uri))

//   const maybeUris = [
//     // clientMetadata.redirect_uris
//     clientMetadata.client_uri,
//     clientMetadata.jwks_uri,
//     clientMetadata.logo_uri,
//     clientMetadata.tos_uri,
//     clientMetadata.policy_uri,
//   ];

  
//   for (const uri in maybeUris) {
//     if (!uri) {
//       continue;
//     }

//     const url = new URL(uri);
//     const valid = redirectUrls.some((rurl) => {
//       return url.protocol === rurl.protocol && url.host !== rurl.host;
//     })
//   }
// }