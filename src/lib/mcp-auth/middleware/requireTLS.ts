import type { MiddlewareHandler } from 'hono';

/**
 * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security
 */
export const requireTLS = (): MiddlewareHandler => {
  return async (c, next) => {
    const url = new URL(c.req.url);

    if (url.protocol === 'https:') {
      c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      return await next();
    }
  
    url.protocol = 'https:';
    return c.redirect(url, 301);
  };
}