import z from 'zod';

const ZAuthTokenMethod = z.enum([
  'client_secret_basic',
  'client_secret_post',
  'none',
]);

// todo: could be 'plain'; make customizable?
const ZCodeChallengeMethod = z.enum(['S256']);

const ZGrantType = z.enum([
  'authorization_code',
  'client_credentials',
  'refresh_token',
]);

const ZResponseType = z.enum(['code']);

//

export const ZCredentials = z.object({
  client_id: z.string().optional(),
  client_secret: z.string().optional(),
});


// Authorize

export const ZAuthorizationRequestClientParams = z.object({
  client_id: z.string(),
  // https://datatracker.ietf.org/doc/html/rfc3986#section-6.2.1
  redirect_uri: z.string().optional(),
});

export const ZAuthorizationRequestParams = z.object({
  response_type: ZResponseType,
  code_challenge: z.string(),
  code_challenge_method: ZCodeChallengeMethod,
  scope: z.string().optional(),
  state: z.string().optional(),
});

// Register

export const ZRegistrationRequestParams = z.object({
  grant_types: ZGrantType
    .array()
    .optional()
    .default(['authorization_code']),
  response_types: ZResponseType
    .array()
    .optional()
    .default(['code']),
  redirect_uris: z.string().array().optional(),
  token_endpoint_auth_method: ZAuthTokenMethod
    .optional()
    .default('client_secret_basic'),
  scope: z.string().optional(), // defaulted
  software_statement: z.string().optional(),
  //
  client_name: z.string().optional(),
  client_uri: z.string().optional(),
  logo_uri: z.string().optional(),  
  contacts: z.string().array().optional(),
  tos_uri: z.string().optional(),
  policy_uri: z.string().optional(),
  jwks_uri: z.string().optional(),
  jwks: z.looseObject({}).optional(),
  software_id: z.string().optional(),
  software_version: z.string().optional(),
  metadata: z.looseObject({}).optional(),
});

// Token

const ZCodeTokenRequestParams = z.object({
  grant_type: z.literal('authorization_code'),
  code: z.string(),
  code_verifier: z.string(),
  redirect_uri: z.string().optional(),
  scope: z.string().optional(),
  // resource
});

const ZCredentialsTokenRequestParams = z.object({
  grant_type: z.literal('client_credentials'),
  scope: z.string().optional(),
})

const ZRefreshTokenRequestParams = z.object({
  grant_type: z.literal('refresh_token'),
  refresh_token: z.string(),
  scope: z.string().optional(),
  // resource
});

export const ZTokenRequestParams = z.discriminatedUnion('grant_type', [
  ZCodeTokenRequestParams,
  ZCredentialsTokenRequestParams,
  ZRefreshTokenRequestParams,
]);
