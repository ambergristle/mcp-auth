
## High Pri
- rate limiting
- authenticating registration requests
- authorize middleware
- time in seconds or ms
- validate request requirements
  - register (`post`, `application/json`)
  - authorize (`post` or `get`, `application/x-www-form-url-encoded`)
  - token (`post`, `application/x-www-form-url-encoded`)

## Mid Pri
### Registration
- optionally generate client ID
- add basic metadata uri validation
  - could be done for auth code grant
  - feels sort of insuficcient
  - https://datatracker.ietf.org/doc/html/rfc7591#page-30
- openid
### Authorization/Token
- add `resource` parameter support

## Low Pri
### Registration
- can `jwks` validation be stricter?
  - consumption is entirely on the end user


## General
* handling validation errors
- should schemas (or anything) be doing any defaulting?
  - vs throw
- set provider in middleware?
- improve error handling?
- defaulting IDs and timestamps?

- sort out date v number for timestamps
- auth for mcp routes
  - what about actual auth on routes?
- finish drizzle provider
- draft docs
- tests
- clean up schemas
  - error messages
- clean up users/sessions utils





### MCP Auth
- handlers
  - authorize
  - register
  - token
  - revoke
- middleware
  - auth for mcp routes
  - auth for mcp auth endpoints
  - cors
  - require tls

### Example
- routes
  - index
  - auth
  - mcp
    - auth
- middleware
  - db provider