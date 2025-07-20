import { Hono } from 'hono';
import auth from './auth';
import { getCurrentSession } from './lib/sessions';
import { dbProvider } from './middleware/dbProvider';

// todo: csrf :: Origin > Referer
const app = new Hono()
  .route('/', auth)

  .use(dbProvider)
  .use('*', async (c, next) => {
    const { session } = await getCurrentSession(c);

    if (!session) {
      return c.redirect('/login');
    }

    await next();
  })

  .get('/', (c) => {
    return c.text('index');
  })

export default app;
