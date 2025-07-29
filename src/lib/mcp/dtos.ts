import { z } from 'zod';

export const ZClientMetadata = z.object({
  redirect_uris: z.string().array(),
  // default client_secret_basic
  token_endpoint_auth_method: z.enum([
    'none',
    'client_secret_post',
    'client_secret_basic'
  ]).optional(), // if none === public (can't store/use secret)
  // default authorization_code
  grant_types: z.enum([
    'authorization_code',
    'implicit',
    'password',
    'client_credentials',
    'refresh_token',
    'urn:ietf:params:oauth:grant-type:jwt-bearer',
    'urn:ietf:params:oauth:grant-type:saml2-bearer'
  ]).array().optional(),
  response_types: z.enum([
    'code',
    'token'
  ]).array().default(['code']).optional(),
  client_name: z.string().optional(),
  client_uri: z.string().optional(),
  logo_uri: z.string().optional(),
  scope: z.string().optional(), // space-separated list
  contacts: z.string().array().optional(),
  tos_uri: z.string().optional(),
  policy_uri: z.string().optional(),
  jwks_uri: z.string().optional(),
  // jwks: z.object({})
  software_id: z.string().optional(),
  software_version: z.string().optional(),
  software_statement: z.string().optional(), // takes precedence if included
  metadata: z.looseObject({}).optional(),
});

/**
 * @see https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.1
 */
export const ZAuthorizationQuery = z.object({
  // core
  response_type: z.enum(['code', 'token']).optional(), // required
  client_id: z.string().optional(), // required
  redirect_uri: z.string().optional(),
  scope: z.string().optional(), // openid profile email offline_access
  state: z.string().optional(), // recommended
  // challenge?
  code_challenge: z.string().optional(),
  code_challenge_method: z.enum(['plain', 's256', 'S256']).optional(),
  nonce: z.string().optional(),
  // proprietary?
  prompt: z.enum(['none', 'consent', 'login', 'select_account']).optional(),
  display: z.enum(['page', 'popup', 'touch', 'wap']).optional(),
  // ui_locales: z.string().optional(),
  max_age: z.number().optional(),
  acr_values: z.string().optional(),
  login_hint: z.string().optional(),
  id_token_hint: z.string().optional(),
});

export type VerificationValue = z.infer<typeof ZVerificationValue>;
export const ZVerificationValue = z.object({
  clientId: z.string(),
  userId: z.string(),
  redirectUri: z.string(),
  scopes: z.string().array(),
  requireConsent: z.boolean(),
  state: z.string().optional(),
  codeChallenge: z.string(),
  codeChallengeMethod: z.string(),
  nonce: z.string(),
});