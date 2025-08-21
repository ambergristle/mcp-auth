
export type MaybePromise<T> = T | Promise<T>;

export type Nullable<T> = T | null;


export type OAuthGrantType = 
  | 'authorization_code'
  | 'client_credentials'
  | 'refresh_token';

export type OAuthCodeChallengeMethod = ''

export type OAuthResponseType = 'code';

export type OAuthTokenAuthMethod = 
  | 'client_secret_basic'
  | 'client_secret_post'
  | 'none';

  
/**
 * @see https://datatracker.ietf.org/doc/html/rfc7591#section-2
 */
export type ClientMetadata = {
  /**
   * @default 'authorization_code'
   */
  grant_types?: OAuthGrantType[];
  /**
   * If provided, must include 'code' if grant_types includes 'authorization_code'
   * @default 'code'
   */
  response_types?: OAuthResponseType[];
  /**
   * Required if grant_types includes 'authorization_code'
   */
  redirect_uris?: string[];
  /**
   * How client authenticates token requests
   * @default 'client_secret_basic'
   */
  token_endpoint_auth_method?: OAuthTokenAuthMethod;
  /**
   * Space-separated list of scopes that server may default
   */
  scope?: string;
  /**
   * If included, must be validated, and takes precedence over metadata in body
   * @see https://datatracker.ietf.org/doc/html/rfc7591#section-2.3
   */
  software_statement?: string;

  // 

  client_name?: string;
  client_uri?: string;
  logo_uri?: string;
  contacts?: string[];
  tos_uri?: string;
  policy_uri?: string;
  /**
   * Is exclusive with jwks
   */
  jwks_uri?: string;
  /**
   * Is exclusive with jwks_uri
   * @see https://datatracker.ietf.org/doc/html/rfc7517
   */
  jwks?: Record<string, unknown>;
  software_id?: string;
  software_version?: string;
  metadata?: Record<string, unknown>;
}

type ClientRegistrationData = ClientMetadata & {
  client_id: string;
  client_id_issued_at: number;
  client_secret?: string;
  client_secret_expires_at?: number;
}

type RegisteredClientMetadata = ClientRegistrationData & Pick<
  Required<ClientMetadata>, 
  'grant_types' | 'token_endpoint_auth_method' | 'scope'
>

export type Client = {
  id: string;
  clientId: string;
  userId: string;
  scopes: string[];
  grantTypes: OAuthGrantType[];
  redirectUris?: string[];
  authMethod: OAuthTokenAuthMethod;
  clientSecret?: string;
  metadata: Record<string, any>;
}

export type AuthClient = Pick<Client, 
  | 'clientId'
  | 'scopes'
  | 'authMethod'
  | 'clientSecret'
>

export type ClientGrantInfo = Pick<Client,
  | 'clientId'
  | 'grantTypes'
  | 'scopes'
  | 'redirectUris'
>

export type AuthorizationGrant = {
  id: string;
  clientId: string;
  redirectUri: string;
  scopes: string[];
  code: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  expiresAt: number;
  exchanged: boolean;
}

export type Tokens = {
  clientId: string;
  clientType: 'public' | 'confidential';
  authGrantId: string;
  grantScopes: string[];

  scopes: string[]; // access and refresh token

  accessToken: string;
  // accessTokenRevoked: boolean;
  accessTokenExpiresAt: number;
  refreshToken: string;
  refreshTokenExpiresAt: number;

  refreshTokenRevoked: boolean;
}

export type RefreshToken = {
  clientId: string;
  clientType: 'public' | 'confidential';
  authGrantId: string;
  grantScopes: string[];
  scopes: string[];
  token: string;
  state: 'valid' | 'rotated' | 'revoked';
  expiresAt: number;
}