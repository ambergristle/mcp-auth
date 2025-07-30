import { createMiddleware } from 'hono/factory';

/**
 * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security
 */
export const upgradeConnection = createMiddleware(async (c, next) => {
  const url = new URL(c.req.url);

  if (url.protocol === 'http:') {
    url.protocol = 'https';
    return c.redirect(url, 301);
  }

  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  await next();
});