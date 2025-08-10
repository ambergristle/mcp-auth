import type { Context } from 'hono';

/**
 * @see https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.2.1
 */
type AuthorizationErrorCode =
  | 'invalid_request' // missing required param, includes invalid param, duplicates param, or otherwise malformed
  | 'unauthorized_client' // client cant ask for authorization code with this method
  | 'access_denied'
  | 'unsupported_response_type' // auth server does not support granting authorization code with this method
  | 'invalid_scope' // invalid, unknown, or malformed scope
  | 'server_error' // unexpected server error (500)
  | 'temporarily_unavailable' // server overloaded or under maintenance (503)

type AuthorizationErrorParams = {
  code: AuthorizationErrorCode;
  description?: string;
  state?: string;
}

export class AuthorizationError implements AuthorizationErrorParams {
  url: string;
  code: AuthorizationErrorCode;
  description?: string;
  state?: string;

  constructor(url: string, params: AuthorizationErrorParams) {
    this.url = url;
    this.code = params.code;
    this.description = params.description;
    this.state = params.state;
  }

  static redirect(c: Context, url: string, params: AuthorizationErrorParams) {
    const redirectTo = new URL(url);

    redirectTo.searchParams.set('error', params.code);
    
    if (params.description) {
      redirectTo.searchParams.set('error_description', params.description);
    }

    if (params.state) {
      redirectTo.searchParams.set('error_description', params.state);
    }

    return c.redirect(redirectTo, 302);
  }

  redirect(c: Context) {
    return AuthorizationError.redirect(c, this.url, this);
  }
}

/**
 * @see https://datatracker.ietf.org/doc/html/rfc6749#section-5.2
 */
type TokenErrorCode =
  | 'invalid_request' // invalid or missing parameters, multiple credentials, multiple auth schemes, etc
  | 'invalid_client' // missing client, invalid or missing auth; if 'Authorization' header used, `WWW-Authenticate` must be included
  | 'invalid_grant' // auth code, user creds, or refresh token are invalid, expired, revoked, don't match redirect URI, or issued to another client
  | 'unauthorized_client' // client cant use grant type
  | 'unsupported_grant_type' // grant type unsupported
  | 'invalid_scope' // scope is invalid, malformed, or exceeds client permissions
  | 'server_error'

type TokenErrorParams = {
  code: TokenErrorCode;
  description?: string;
  header?: boolean;
  // uri?: string;
}

export class TokenError implements TokenErrorParams {
  code: TokenErrorCode;
  description?: string;
  header?: boolean;

  constructor(params: TokenErrorParams) {
    this.code = params.code;
    this.description = params.description;
    this.header = params.header;
  }

  static json(c: Context, params: TokenErrorParams) {
    const status = params.code === 'invalid_client' 
      ? 401 
      : params.code === 'server_error'
        ? 500
        : 400;

    if (params.header) {
      c.header('WWW-Authenticate', 'Basic');
    }

    return c.json({
      error: params.code,
      error_description: params.description,
    }, status);
  }

  json(c: Context) {
    return TokenError.json(c, this);
  }
}

/**
 * @see https://datatracker.ietf.org/doc/html/rfc7591#section-3.2.2
 */
type RegistrationErrorCode = 
  | 'invalid_redirect_uri'
  | 'invalid_client_metadata'
  | 'invalid_software_statement'
  | 'unapproved_software_statement'
  | 'server_error'

type RegistrationErrorParams = {
  code: RegistrationErrorCode;
  description?: string;
}

export class RegistrationError implements RegistrationErrorParams {
  code: RegistrationErrorCode;
  description?: string;

  constructor(params: RegistrationErrorParams) {
    this.code = params.code;
    this.description = params.description;
  }

  static json(c: Context, params: RegistrationErrorParams) {
    const status = params.code === 'server_error' ? 500 : 400;
    
    return c.json({
      error: params.code,
      error_description: params.description,
    }, status);
  }

  json(c: Context) {
    return RegistrationError.json(c, this);
  }
}
