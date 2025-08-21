## Intro

### Nomenclature
- client: an oauth2.0 or oauth 2.1 client responsible for 


### 

- clients need a unique id to interact with oauth server
  - may also need other credentials, namely a secret
- clients get this by registering
  - dynamic registration allows for clients to register programmatically
- 




### Register

https://datatracker.ietf.org/doc/html/rfc7591

- get request, json payload
- must be protected by tls
  - response includes clear-text credentials
- must included no-cache headers
  'Cache-Control': 'no-store',
  'Pragma': 'no-cache',

- registration endpoint accepts client metadata
  - used to configure oauth process, if available
  - public stuff

- clients may also be issued a software statement
  - this encodes
  - takes precedence

- the request is processed
  - missing or invalid values can be defaulted, or request rejected
  - if registration allowed, new client created in the db, with id and maybe secret
  - discovery, registration management
    - https://datatracker.ietf.org/doc/html/rfc7592

- return json with
  - client id
  - all registered client metadata
    - configurations
    - oauth metadata
  - (optionally) credentials

- errors
  - https://datatracker.ietf.org/doc/html/rfc7591#section-3.2.2

> may need to clear client cache during dev

- human readability

#### How it works

- request requirements are validated
  - rate limit
- in order to register, user agent must be signed in to app
  - tracked using session cookie!
- requested client metadata is parsed to enforce types
- oauth rules enforced
  - grant type -> response type
  - client credentials -> confidential client
  - no duplicate jwks
  - only allowed scopes
- client id + secret generated
  - generating secrets
  - secret expiration
- record added to db
- data returned

#### Metadata

https://datatracker.ietf.org/doc/html/rfc7591#section-2

- software statements
  - https://datatracker.ietf.org/doc/html/rfc7591#section-2.3
- 

redirect_uris: required for flows that require redirection (Authorization Code). the uris the server may redirect to
  - must be
    - tls-protected
    - local
    - non-http app-specific

token_endpoint_auth_method: how client will authenticate token requests
  - client_secret_basic: (default) authenticates with credentials in HTTP Basic
  - client_secret_post: authenticates with credentials in POST body
  - none: public client, no client secret, does not authenticate token requests. not valid for Client Credentials grant
    - usually for clients that can't securely store/use creds

grant_types: how client can generate access tokens
  - (default) authorization_code
  - client_credentials
  - refresh_token 
some grant types are not currently supported: implicit, password, bearer tokens
  - implicit and password are somewhat niche, removed from 2.1
  - bearer tokens are X
- grant_type passed to /token must be one of registered types

> Similarly, the "authorization_code"
   grant type is used to represent access on behalf of an end-user, but
   the "client_credentials" grant type represents access on behalf of
   the client itself.  For security reasons, an authorization server
   could require that different scopes be used for these different use cases, and, as a consequence, it MAY disallow these two grant types
   from being registered together by the same client.

response_types: how the /authorize endpoint should respond
  - code (default, for authorization_code)

scope: the maximum scopes the client wants to use, may be defaulted

other stuff like client_name or logo_uri that are mostly useful for UI
  - any uris should be validated
    - The authorization server SHOULD check to see if the "logo_uri", "tos_uri", "client_uri", and "policy_uri" have the same host and scheme as those defined in the array of "redirect_uris" and that all of these URIs resolve to valid web pages.
  - possible client duplication:
    - same "software_id" and "software_version" values as another existing client

optional `metadata` field for extra stuff


## Authorize

## Token

## Revoke



Clients can request new Access Tokens from the `/token` endpoint using these three authorization grants:

- **Authorization Code:** Using a one-time Authorization Code returned from `/authorize`.

- **Client Credentials:** With their `client_id` and `client_secret`.

- **Refresh Token:** In exchange for a Refresh Token.

> The Implicit and Password grant types are not currently supported, and there are no plans to do so. Implicit grants are less secure, and are [removed in OAuth2.1](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-10.1).

https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-10

Requests to the `/token` endpoint must use the `POST` method, passing rquest data with the `application/x-www-form-urlencoded` format.

### Request Authorization

Client requests need to be authorized if using the `client_credentials` grant, or if the client was given a `client_secret`.

To authenticate requests, clients must include their `client_id` and `client_secret` using their registered authentication scheme:

- `client_secret_basic`: in the `Authorization: Basic` header, or
- `client_secret_post`: in the request body

Public clients (those registered with the authentication scheme `none`) must not attempt to authentication requests.

Requests using an authentication scheme different from the one registered to the client will be rejected.

### Grant Flows

- scope

#### Authorization Code

Requests using the `authorization_code` grant must include the Authorization Code

- `client_id`: _optional_
- `code`
- `code_verifier`
- `redirect_uri`: _optional_
- `scope`: _optional_

The code is used to retrieve the requested grant specifications, and validate that the request matches them.

Single-use
https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-7.5.3

PKCE
https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-10

https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-7.5.2

#### Client Credentials

Requests using the `client_credentials` grant must be authenticated, so they include the `client_id`.

- `scope`: _optional_

#### Refresh Token

Refresh Tokens are used to get new Access Tokens using the same grant.


If the request is authenticated or includes a `client_id`, the server must verify that the `refresh_token` was granted to the same client.

- `refresh_token`:
- `scope`: _optional_

If refresh token has been revoked or is expired, the request is rejected.

For security reasons, token rotation is used.

https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-4.3.1

Each refresh request generates a new Access Token and a new Refresh Token, with [the same scope as the client's Refresh Token](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13#section-4.3.3).

- mutual tls: https://datatracker.ietf.org/doc/html/rfc8705
- dpop jwts: https://datatracker.ietf.org/doc/html/rfc9449

