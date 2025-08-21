To install dependencies:
```sh
bun install
```

To run:
```sh
bun run dev
```

open http://localhost:3000


OAuth 2.0
https://datatracker.ietf.org/doc/html/rfc6749

OAuth 2.0 - Dynamic Registration
https://datatracker.ietf.org/doc/html/rfc7591

OAuth 2.0 - Revocation
https://datatracker.ietf.org/doc/html/rfc7009

OAuth 2.0 - Protected Resource Metadata
https://datatracker.ietf.org/doc/html/rfc9728

OAuth 2.0 - Auth Server Metadata
https://datatracker.ietf.org/doc/html/rfc8414

OAuth 2.0 - PKCE
https://datatracker.ietf.org/doc/html/rfc7636

OAuth 2.1
https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13

## General

### Request Validation
- method, content type
- data
  - library, errors
  - which data to validate, default

## Handlers
- which grant types to support
- flows
  - how tokens are exchanged
    - refresh tokens?
  - authorize is for auth code only

### Register
- request/response
  - no cache
- authentication
- software statement
- grant type data validation
  - grant type + response type alignment
  - uri validation
  - client credentials
- scopes
- issuing id + secret
- registering clients
  - which data to store

### Authorize
- flow?
  - state
  - nonce?
- request/response
  - both get + post supported
  - redirect uri requirements
- splitting try/catch blocks, responses
- scopes
- PKCE

### Token
- request/response
  - no cache
  - scopes
- authentication
- grant type flows
  - auth code requirements
    - single-use
    - PKCE
    - exchange
  - client credentials
    - no refresh
  - refresh
    - client matching
    - rotation
    - exchange

## Middleware

### Authenticate Client

### Authorize Requests

### CORS

### Require TLS