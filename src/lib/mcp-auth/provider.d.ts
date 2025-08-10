import type { Context } from 'hono';
import type {
  AuthClient,
  AuthorizationGrant,
  ClientGrantInfo,
  ClientRegistrationData,
  MaybePromise,
  Nullable,
  RegisteredClientMetadata,
  Tokens,
} from './types';

export type AuthProvider = {
  verifyAccessToken: (token: string) => Promise<{
    clientId: string;
    scopes: string[];
    expiresAt: number;
  }>;
}

export type AuthenticateProvider = {
  getClientCredentials: (clientId: string) => MaybePromise<Nullable<AuthClient>>;
}

export type AuthorizeProvider = {
  getClient: (clientId: string) => MaybePromise<Nullable<ClientGrantInfo>>;
  createAuthorizationGrant: (authorizationGrant: AuthorizationGrant) => MaybePromise<void>;
}

export type RegisterProvider = {
  registerClient: (clientMetadata: ClientRegistrationData) => MaybePromise<RegisteredClientMetadata>;
}

export type TokenProvider = {
  getAuthorizationGrant: (authorizationCode: string) => MaybePromise<Nullable<AuthorizationGrant>>;
  // invalidateAuthorizationGrant: (id: string) => MaybePromise<void>;
  getTokens: (refreshToken: string) => MaybePromise<Nullable<Tokens>>;
  exchangeAuthorizationCode: (tokenData: {
    clientId: string;
    authGrantId: string;
    scopes: string[];
  }) => MaybePromise<{ accessToken: string; refreshToken: string }>;
  exchangeCredentials: (tokenData: {
    clientId: string;
    scopes: string[];
  }) => MaybePromise<{ accessToken: string; }>;
  exchangeRefreshToken: (tokenData: {
    clientId: string;
    authGrantId: string;
    refreshToken: string;
    scopes: string[];
  }) => MaybePromise<{ accessToken: string; refreshToken: string }>;
}

type Provider = AuthProvider | AuthenticateProvider | AuthorizeProvider | RegisterProvider | TokenProvider;

export type ProviderAdapter<P extends Provider> = P | ((c: Context) => P);
