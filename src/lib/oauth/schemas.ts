import { z } from 'zod';
import type { $ZodRawIssue } from 'zod/v4/core/errors';

const requiredOrInvalid = (issue: $ZodRawIssue) => {
  return !issue.input
    ? `${issue.path} is required`
    : `invalid ${issue.path}`;
}

const ZRedirectUri = z
  .string({
    error: requiredOrInvalid,
  })
  .refine((uri) => URL.canParse(uri), {
    error: 'redirect_uri must be absolute',
  })
  .refine((uri) => uri.startsWith('https'), {
    error: 'redirect_uri must use https',
  })
  .refine((uri) => !uri.includes('#'), {
    error: 'redirect_uri cannot include fragment',
  });

export const ZClientAuthorizationParams = z.object({
  client_id: z.string({
    error: requiredOrInvalid,
  }),
  // https://datatracker.ietf.org/doc/html/rfc3986#section-6.2.1
  redirect_uri: ZRedirectUri.optional(),
});

export const ZAuthorizationRequestParams = z.object({
  // todo: handle exposure to openapi
  response_type: z.enum(['code', 'token']),
  // todo: optional?
  code_challenge: z.string({
    error: requiredOrInvalid,
  }),
  // todo: could be 'plain'; make customizable?
  code_challenge_method: z.literal('S256', { 
    error: requiredOrInvalid,
  }),
  scope: z.string({
    error: 'invalid scope'
  }).optional(),
  // todo: require?
  state: z.string({
    error: 'invalid state'
  }).optional(),
});

// #endregion

// #region /register

export const ZRegistrationRequestData = z.object({
  // required since flow(s) require redirects
  redirect_uris: ZRedirectUri.array(),
  // default: client_secret_basic
  token_endpoint_auth_method: z.enum([
    'none',
    'client_secret_post',
    'client_secret_basic',
  ]).optional(),
  // default: authorization_code ONLY
  grant_types: z.enum([
    'authorization_code',
    'implicit',
    'password',
    'client_credentials',
    'refresh_token',
    'urn:ietf:params:oauth:grant-type:jwt-bearer',
    'urn:ietf:params:oauth:grant-type:saml2-bearer',
  ]).array().optional(),
  // default: code ONLY
  response_types: z.enum([
    'code',
    'token',
  ]).array().optional(),
  client_name: z.string().optional(),
  // todo: validate uri, legit page
  client_uri: z.string().optional(),
  // todo: validate uri, legit image
  logo_uri: z.string().optional(),
  // can be defaulted
  scope: z.string().optional(),
  contacts: z.string().array().optional(),
  // todo: validate uri, legit page, should be displayed if provided
  tos_uri: z.string().optional(),
  // todo: validate uri, legit page, should be displayed if provided
  policy_uri: z.string().optional(),
  // todo: validate uri, legit jwk set
  // preferred over jwks
  jwks_uri: z.string().optional(),
  // https://datatracker.ietf.org/doc/html/rfc7517
  jwks: z.looseObject({}).optional(),
  software_id: z.string().optional(),
  software_version: z.string().optional(),
  software_statement: z.string().optional(),
  metadata: z.looseObject({}).optional(),
});

// #endregion

// #region /token

export const ZAccessTokenRequestParams = z.object({
  grant_type: z.literal('authorization_code'),
  code: z.string(),
  code_verifier: z.string(),
  redirect_uri: z.string(), // technically optional if not included in auth
  client_id: z.string().optional(),
  // resource?
});

export const ZRefreshTokenRequestParams = z.object({
  grant_type: z.literal('refresh_token'),
  refresh_token: z.string()
  // scope?
  // resource?
});

export const ZTokenRequestParams = z.discriminatedUnion('grant_type', [
  ZAccessTokenRequestParams,
  ZRefreshTokenRequestParams,
]);

// #endregion

export const joinZodErrors = (error: z.ZodError) => {
  return error.issues.map(({ message }) => message).join(', ');
}