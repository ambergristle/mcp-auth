import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';

const mcpServer = new McpServer({
  name: 'mcp-server',
  version: '0.0.1',
})

const protectedResourceMetadata = {
  // https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization#authorization-server-location
  authorization_servers: ''
}

// 401 WWW-Authenticate Bearer
// if unauthed

export { mcpServer };