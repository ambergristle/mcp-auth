import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { AccessTokens } from '../../db/schema';
import { dbProvider } from '../../middleware/dbProvider';

// basicall validation?

const session = new Hono()

  .options('/session', (c) => {
      c.header('Access-Control-Allow-Origin', '*');
      c.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
      c.header('Access-Control-Allow-Headers', 'Authorization');
      c.header('Access-Control-Max-Age', '86400');
  
      return c.body(null);
    })
  
  .get('/session', dbProvider, async (c) => {
    const accessToken = c.req.header('Authorization')?.replace('Bearer ', '');
    if (!accessToken) {
      return c.json(null, 401, {
        'WWW-Authenticate': 'Bearer', // todo: why not full?
      });
    }

    const tokens = await c.var.db
      .select()
      .from(AccessTokens)
      .where(eq(AccessTokens.accessToken, accessToken))
      .limit(1)
      .then(([result]) => {
        if (!result) {
          return null;
        }
        return result;
      });

    if (!tokens) {
      return c.json(null, 401); // todo
    }

    return c.json(tokens); // todo: parse
  });

export default session;