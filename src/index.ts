import { Hono } from 'hono';
import { logger } from 'hono/logger'
import { upgradeConnection } from './middleware/upgradeConnection';
import wellKnown from './routes/well-known';

const app = new Hono()
  .use(logger())

  .use('*', upgradeConnection)
  .route('/', wellKnown)

export default app;
