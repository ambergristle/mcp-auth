
### High-level

- BA bakes registration auth and persistence right into the handlers, also manages endpoints
- MCP provides handlers that you can plug in, require persistence injection. registration auth is out of scope

- BA supports `implicit` registration

### Register

1. Validate request
  - Must use TLS
  - Must be `POST`, `application/json`
  - Must authenticate with application OAuth
2. Parse request data
  - Simplifies parameter data type validation
3. Parse software statement (optional)
  - If parser is provided, try to extract encoded metadata
  - Software statement metadata takes priority over body
4. Validate grant configuration params
  - If `authorization_code` grant requested
    - AND `response_types` is provided, `response_types` must include `code`
    - `redirect_uris` are required for grants that use redirects
    - `redirect_uris` must be valid
  - If `client_credentials` grant requested
    - AND `token_endpoint_auth_method` is provided, it must not be `none`
  - Both `jwks_uri` and `jwks` cannot be provided
    - `jwks_uri` is preferred
  - Validate provided `scope`
    - Must match configured scopes
5. Generate `client_id` and `client_secret`
6. Create client
7. Return registered client metadata as json
  - Include no-cache headers

- BA has baked-in registration auth, MCP doesn't really include it
- BA doesn't deal with statement at all, MCP leaves it to the provider
- neither BA nor MCP validate jwks uris; BA doesn't strictly validate redirect uris
- auth doesn't strictly need to throw; could just default to appropriate
  - throwing minimizes unused registrations
- how much validation can/should happen in provider?
  - who creates client id?
- add secret expiration? BA doesn't have at all
- MCP doesn't set pragma header
- neither BA nor MCP check scope

### Authorize

- only used by `authorization_code` flow

- when to do PKCE
- `plain` code challege method
- pass `nonce` through request?
- consent workflows?

1. Validate request
  - Must use TLS
  - Must be `GET` or `POST`, `application/x-www-form-urlencoded`
2. Parse request data
  - Simplifies parameter data type validation
3. Get stored client data using request `client_id`
  - `client_id` must match registered client
  - check if client has been disabled
  - `redirect_uri` is required if it wasn't registered
    - otherwise,  must match one of registered
  - having validated redirect uri means it can be used
4. Parse grant request data
  - Simplifies parameter data type validation
5. Validate grant configuration params
  - Requested scopes cannot exceed registered scopes
6. Create request record
7. Redirect to provided uri with code and state (if provided)

- BA requires auth at authorize
- BA doesn't support default to registered uri
- BA doesn't actually support implicit
- BA uses options rather than registered scopes
- PKCE is optional for BA, required for MCP
- BA requires state

### Token

- can be authed, if client is confidential

1. Validate request
  - Must use TLS
  - Must be `POST`, `application/x-www-form-urlencoded`
2. Try to authenticate client request
  - If client is not public, authentication is required
  - If attempted, must be valid
3. Parse request data
  - Simplifies parameter data type validation
4. Switch on grant type
  - `authorization_code`
    a. Validate request data
      - `client_id` must be provided either in body or auth
    b. Get grant by code
      - Must exist
      - Must match `client_id`
      - Provided `redirect_uri` must match that used when getting code
      - Scopes must be equal to or less than given to grant
    c. PKCE check
    d. Invalidate authorization grant; single-use
    e. Generate tokens
  - `client_credentials`
    a. Validate request data
      - Scopes must be equal to or less than given to grant
    b. Generate tokens
  - `refresh_token`
    a. Get tokens with refresh token
      - `client_id` must match
      - `refresh_token` cannot be revoked, rotated, or expired
    b. Validate scopes
      - Must be less than or equal to authorized
    c. Generate tokens
5. Return tokens

- optional refresh token generation?
- PKCE required?
- resource param?
- BA requires redirect uri
- BA duplicate deletes verification record
- BA signs ID token
- generate openid token?