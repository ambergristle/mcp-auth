import { GitHub } from 'arctic';
import { env } from 'hono/adapter';
import { createMiddleware } from 'hono/factory';
import type { EnvVars } from '../types';

export const githubOAuthProvider = createMiddleware<{
  Variables: {
    github: GitHub;
  }
}>(async (c, next) => {
  if (!c.var.github) {
    const {
      GITHUB_CLIENT_ID,
      GITHUB_CLIENT_SECRET,
    } = env<EnvVars>(c);

    const github = new GitHub(
      GITHUB_CLIENT_ID,
      GITHUB_CLIENT_SECRET,
      'http://localhost:3000/login/webhook',
    );

    c.set('github', github);
  }

  await next();
})