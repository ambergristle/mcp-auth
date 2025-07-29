import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';

const mcpServer = new McpServer({
  name: 'mcp-server',
  version: '0.0.1',
})

export { mcpServer };