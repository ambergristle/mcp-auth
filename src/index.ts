import { Hono } from 'hono';
import mcp from './scratch/mcp';
import wellKnown from './scratch/well-known';

const app = new Hono()

  .get('/', (c) => {
    console.log(c.req);
    return c.text('Hello Hono!');
  })

  .route('/mcp', mcp)

  .route('/.well-known', wellKnown)

export default app;
