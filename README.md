To install dependencies:
```sh
bun install
```

To run:
```sh
bun run dev
```

open http://localhost:3000

## Grant Types
- Authorization Code: https://datatracker.ietf.org/doc/html/rfc6749#section-4.1
- Implicit: https://datatracker.ietf.org/doc/html/rfc6749#section-4.2
- Password: https://datatracker.ietf.org/doc/html/rfc6749#section-4.3
- Credentials: https://datatracker.ietf.org/doc/html/rfc6749#section-4.4.1

## Workflow

### PKCE
- pronounced 'pixy'
- an extension of the Authorization Code flow to prevent CSRF and auth code injection attacks
- not a replacement for auth/client credential
- a unique crypto-random key (code verifier) is created for each authorization request
- code verifier's transformed value (code challenge) is sent with request to get auth code
- the auth code and verifier are sent to the token endpoint, where it is matched against previously-received code verifier

### Authorization

- clients make a request to the `/authorize` endpoint after registration
  - the endpoint must support `GET` requests, but may also support `POST`s 
- this is the first (and in some cases the last) step in receiving an access token, used to authorize requests against the protected resource
- the endpoint can support two different grant types:
  - Authorization Code
  - Implicit
  - the issuing of Password Credentials is not covered by the spec
  - when using Client Credentials grant, the `/authorize` request is superfluous
- request data is passed via `application/x-www-form-urlencoded` query params:

```typescript
type AuthorizationRequestData = {
  client_id: string;
  response_type: 'code';
  redirect_uri?: string;
  scope?: string;
  state?: string;
  // auth code only
  code_challenge?: string
  /** @default 'plain' */
  code_challenge_method?: 'plain' | 'S256';
}
```

- only the `client_id` and `response_type` are strictly required
  - the `response_type` reflects the client's `grant_type`
    - `code` for Authorization Code, and `token` for Implicit
- if a `redirect_uri` is included, it must match a registered uri
  - https://datatracker.ietf.org/doc/html/rfc6749#section-3.1.2
  - the uri must also be absolute, and cannot include a fragment
  - if query params are included, they must be included on redirection
- if a scope is not included, the server defaults (or can fail)
  - https://datatracker.ietf.org/doc/html/rfc6749#section-3.3
- state is recommended to prevent cross-site forgery
  - https://datatracker.ietf.org/doc/html/rfc6749#section-10.12

#### Authorization Code
- https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.1
- the client initiates a token request flow, and is validated, receiving a short-lived authorization code to be used at `/token`

1. the `client_id` and `response_type` are validated
2. the `client_id` is used to retrieve client data, to validate the `redirect_uri` and `scope`
  - if multiple `redirect_uri` values are allowed during registration, the param is (here) required to select one
  - additional checks can be run, e.g., whether client has been disabled
3. if a PKCE `code_challenge` and `code_challenge_method` are included in the request, they are stored along with the authorization code for futre validation
  - challenge + method could be encrypted in `code`
  - or could be stored on server
4. the server responds by redirecting to the provided (or registered) uri, adding the following `application/x-www-form-urlencoded` params:

```typescript
type AuthorizationResponseData = {
  code: string;
  state?: string;
}
```

- the `code` must be short-lived (a max 10-minute lifetime is recommended)
  - code size should be documented
- `state` must be included if provided in the request; passed through

- on error
  - https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.2.1
  - if `redirect_uri` is invalid, it shouldn't be used
  - otherwise, the following params are added to the redirect uri

```typescript
type AuthorizationErrorData = {
  error: string;
  error_description?: string;
  state?: string;
}
```
- error code is part of union
- description is url-safe human-readable helper text
- state must be included if passed in request

#### Implicit
- https://datatracker.ietf.org/doc/html/rfc6749#section-4.2.1
- the client requests a token, using its `client_id` and `redirect_uri` to self-assert its identity
  - `response_type` must be `token`
- client authorization is not covered in the spec
- once request parameters are validated, and the client has been authorized, a token is issued and returned as a query parameter in the redirect uri

- the server responds by redirecting to the provided (or registered) uri, adding the following `application/x-www-form-urlencoded` params:

```typescript
type AuthorizationResponseData = {
  access_token: string;
  token_type: string;
  expires_in?: number;
  scope?: string;
  state?: string;
}
```

- `token_type` specifies the type of token and how it should be passed, e.g., `bearer`
  - case-insensitive
  - https://datatracker.ietf.org/doc/html/rfc6749#section-7.1
- the `expires_in` (seconds) param is recommended, and must be provided somehow (e.g., a documented default)
- `scope` is only required if it differs from the requested scope
- `state` is required if included in the request

### Token
- https://datatracker.ietf.org/doc/html/rfc6749#section-5.1
- clients make request to `/token` endpoint to get or refresh an access token
- the request must be POST
- does not need to be authed, unless confidential client
- if authed, auth must be validated
- handler validates 
  - auth code was assigned to client
  - code is valid
  - redirect_uri is present if included in auth req, and matches


```typescript
type AccessTokenRequestData = {
  grant_type: 'authorization_code'; // or implicit
  code: string;
  code_verifier?: string;
  redirect_uri?: string;
  client_id?: string;
}
```

```typescript
type RefreshTokenRequestData = {
  grant_type: 'refresh_token';
  refresh_token: string;
  scope?: string; // can be used to narrow, not extend
}
```

- code verifier is required for PKCE flow
- redirect URI required if included in `/authorize` request, and must match

- response is json

```typescript
type TokenResponseData = {
  access_token: string;
  token_type: string; // eg, bearer, case-insensitive
  expires_in: number; // seconds, token lifetime (recommended)
  refresh_token?: string; // 
  scope?: string; // can be omitted if identical to requested
}
```

```typescript
type TokenResponseHeaders = {
  'Cache-Control': 'no-store';
  'Pragma': 'no-cache';
}
```

## Critical

- getting sessions; which sessions?
  - cookies/signed
    - https://www.rfc-editor.org/info/rfc6265
  - complex state (for github)

- return 405 for disallowed methods
- csrf :: Origin > Referer
  - if not GET/HEAD (or OPTIONS?) & content is form/plain & origin disallowed
  - https://github.com/honojs/hono/blob/main/src/middleware/csrf/index.ts
- standardize cors
  - https://github.com/honojs/hono/blob/main/src/middleware/cors/index.ts

- require tls
  - https://bun.sh/guides/http/tls

### Open Questions
- adding error data to www-authenticate header
  - this seems non-standard
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/WWW-Authenticate
- generating unique user ID values
  - is uuid the best way?
- handling non-standard error responses (code)
- conditionally create refresh token
  - relevant scope?
- strictly speaking, refresh doesn't require client check

#### Access Tokens
- figure out what client + tokens look like
- tokens can be 'reference' or 'self-encoded'
- introspection: https://datatracker.ietf.org/doc/html/rfc7662
- token rotation/invalidation?
  - refresh tokens for public must be sender-constrained or one-time use
  - https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-4.3.1
- what's the right logic for this?

## Roadmap
- token revokation
- configurable PKCE (allow skippable, plain)
  - PKCE required in OAuth 2.1
  - https://oauth.net/2.1/#refreshing-tokens
- internationalize registration
  - https://datatracker.ietf.org/doc/html/rfc7591#section-2.2
- support software statements
- support other auth flows (generalize implementation)
  - some may be deprecated in OAuth 2.1
  - https://oauth.net/2/oauth-best-practice/
- clean up error messages
- allow refresh token narrowing
- resource indicators
  - https://www.rfc-editor.org/rfc/rfc8707.html
- pass nonce through auth to token?

### /authorize
- support post
- where should disabled client rejection happen?
- consent, and general junk in verification code value
  - this is sort of weird, but essentially represents whether to push client to third-party sign-in
- verify response_type matches registered
  - https://datatracker.ietf.org/doc/html/rfc7591#section-2

### /register
- validate uri:
  - client_uri
  - logo_uri
  - tos_uri
  - policy_uri
  - jwks_uri
- validate jwks

### /token
- allow body data in token endpoint?
- any reason to read user data into openid token?
  - session availability in token endpoint? (to get created time)
- verify that /token grant_type matches registered grant_type
  - https://datatracker.ietf.org/doc/html/rfc7591#section-2

### /.well-known
- cors
- verify schemas
- create local types

### Rate Limiting
- looks like fixed window
  - authorize: 15 min window, 100 requests / window
  - register: 60 min window, 20 requests / window
  - token: 15 min window, 50 requests / window

### OpenID
- what even is this?
  - https://openid.net/

### PKCE
- more robust?
  - https://github.com/crouchcd/pkce-challenge/blob/master/src/index.ts



### Register
- official doesn't have session built-in
  - better auth does
- official has basic redirect uri validation baked into schema
  - better auth has none
- official has secret expiration option
  - better auth does not
- official is software statement-agnostic
  - better auth ignores
- neither check jwks/uri confict
- official uses hex secret
  - better-auth uses A-z
- official allows proxy id setting, uses UUID for id
- official defaults in schema
  - better auth does inline, includes some redundant/fragile sets
- official inserts through proxy
  - better auth does directly

### Authorize
- official supports post
  - better auth only supports get
- official doesn't require redirect uri if registered
  - better auth does
- official proxies auth code creation
  - better auth does directly
- official uses resource param
  - better auth does not
- official checks scopes against registered
  - better auth checks against supported
- pkce required by official
  - optional with better auth
- official doesn't obviously redirect/resolve
  - better auth does

### Token
- official only supports body auth
  - better auth supports both body + header

#### better auth
- register
  - duplicate cors max-age header?
  - checks implicit stuff which isn't relevant
- authorize
  - requires redirect uri, even if registered
  - allows implicit (validation)