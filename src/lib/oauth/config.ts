
export const config = {
  appName: 'mcp-auth-demo',
  baseUrl: 'http://localhost:3000',
  supportedScopes: [
    // 'openid', // default
    // 'profile',
    // 'email',
    // 'offline_access',
  ],
  authCodeExpiresInMs: 600 * 1000,
  accessTokenExpiresInMs: 3600 * 1000,
  refreshTokenExpiresInMs: 604800 * 1000,
}