import { StreamableHTTPTransport } from '@hono/mcp';
import { Hono } from 'hono';
import { mcpServer } from '../lib/mcp/server';

const mcp = new Hono()
  // .use(logger())

  .all('/', async (c) => {
    const transport = new StreamableHTTPTransport();
    await mcpServer.connect(transport);
    return transport.handleRequest(c);
  })

export default mcp;



// {
//   redirect_uris: [ 'https://claude.ai/api/mcp/auth_callback' ],
//   token_endpoint_auth_method: 'client_secret_post',
//   grant_types: [ 'authorization_code', 'refresh_token' ],
//   response_types: [ 'code' ],
//   client_name: 'Claude',
//   scope: 'openid profile email offline_access'
// }

// /api/auth/mcp/authorize?response_type=code&client_id=LHQNJDBYhGrXPZmuiKxvjJRLWFruUFrm&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback&code_challenge=0bpp3n5pU7u1wnDeYz5W-oqL3JfHDMgwhNGCfgylUZY&code_challenge_method=S256&state=GVpbsoXVpMt-r68UTg2uT5dl5pu2Q7Gks7fNed9OQAI&scope=openid+profile+email+offline_access

// calls register -> 200
// calls authorize -> redirected to authorize -> 302
// redirected to login with url -> 200
// post to social -> 200
// redirects to auth callback, creating session + user -> 200
// returns/redirects with url for sign-in


// /authorize -> hit auth handler (createAuth) -> mcp hook
// 