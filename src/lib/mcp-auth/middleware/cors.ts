import type { MiddlewareHandler } from 'hono';

type CorsOptions = {
  methods: ('GET' | 'POST')[];
  // contentType: M extends ('POST'[] | ['GET', 'POST']) ? 'application/json' | 'application/x-www-form-urlencoded' : undefined;
  authenticated: boolean;
}

export const cors = ({
  methods,
  authenticated,
}: CorsOptions): MiddlewareHandler => {
  
  return async (c, next) => {
    const allowedHeaders = ['Content-Type'];
    if (authenticated) {
      allowedHeaders.push('Authorization');
    }

    c.header('Access-Control-Allow-Origin', '*');
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Allow-Headers', allowedHeaders.join(', '));
    // Access-Control-Expose-Headers

    if (c.req.method === 'OPTIONS') {
      c.header('Access-Control-Allow-Methods', methods.join(', '));
      c.header('Access-Control-Max-Age', '86400');

      return c.body(null, 204);
    }

    // casting as a less-specific type
    if (!(methods as string[]).includes(c.req.method)) {
      return c.body(null, 405);
    }

    // if (c.req.method === 'POST') {
    //   const contentTypeHeader = c.req.header('Content-Type');
    //   if (!contentTypeHeader || !contentTypeHeader.startsWith(contentType)) {
    //     return c.body(null, 400);
    //   }

    // const body: unknown = contentType === 'application/json'
    //   ? await c.req.raw.json()
    //   : await c.req.raw.formData()
    // if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    //   return c.body(null, 400);
    // }
    // }

    await next();
    
  }
}