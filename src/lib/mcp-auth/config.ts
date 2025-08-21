import { OAuthGrantType, OAuthResponseType, OAuthTokenAuthMethod } from './types';

type Config = {
  appName: string;
  resourceUrl: string;
  issuerUrl: string;
  errorUrl: string;
  supportedScopes: string[];
  defaultScopes: string[];
  tokenAuthMethods: OAuthTokenAuthMethod[];
  grantTypes: OAuthGrantType[];
  responseTypes: OAuthResponseType[];
  authCodeExpiresIn: number;
  accessTokenExpiresIn: number;
  refreshTokenExpiresIn: number;
}

export const config: Config = {
  appName: '',
  resourceUrl: '',
  issuerUrl: '',
  errorUrl: '',
  supportedScopes: [],
  defaultScopes: [],
  grantTypes: [
    'authorization_code',
    'client_credentials',
    'refresh_token',
  ],
  responseTypes: ['code'],
  tokenAuthMethods: [
    'client_secret_basic',
    'client_secret_post',
    'none',
  ],
  authCodeExpiresIn: 0,
  accessTokenExpiresIn: 0,
  refreshTokenExpiresIn: 0,
};