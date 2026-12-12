import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { ZodError } from 'zod';
import { authRoutes, sessionRoutes } from './auth/auth.routes';
import { authSecret, requireLogin } from './auth/session';
import { characterRoutes } from './character/character.routes';
import type { AppEnv, Env } from './context';
import { fieldsOf, HttpError } from './errors';
import { gridRoutes } from './grid/grid.routes';
import { mesaRoutes } from './mesa/mesa.routes';
import { narrationRoutes } from './narration/narration.routes';
import { storageRoutes } from './storage/storage.routes';
import { srdRoutes } from './srd/srd.routes';
import { fileRoutes, userRoutes } from './user/user.routes';

export type { AppEnv, Env } from './context';

/**
 * A API do DnF (Hono): as rotas HTTP que o app e o DM-Control chamam. Só o servidor importa este módulo
 * (`core/server.ts`). Cada módulo tem três camadas:
 * - domain (`@dnf/domain/<módulo>`): schemas Zod, regras puras e a tabela Drizzle;
 * - repository (`core/src/<módulo>/<módulo>.repository.ts`): só as consultas ao banco;
 * - controller + routes (`core/src/api/<módulo>/`): lê a requisição, valida com o domain, decide quem pode o quê e
 *   chama o repository.
 * Abertas: `/health`, `/auth/{email-exists,signup,login,google,logout}` e `/files/avatars/*`. O resto exige login.
 * Chame `Db.use(url)` antes de `Api.create`.
 */
export namespace Api {
  export interface Config {
    env: Env;
  }

  export function create({ env }: Config) {
    authSecret(env); // sem segredo válido a API nem sobe
    const app = new Hono<AppEnv>();

    if (env.CORS_ORIGINS) {
      const origins = env.CORS_ORIGINS.split(',').map((origin) => origin.trim());
      app.use(
        '*',
        cors({
          origin: origins.includes('*') ? '*' : origins,
          allowHeaders: ['Authorization', 'Content-Type', 'X-DNF-Cookie'],
          allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
          maxAge: 600,
        }),
      );
    }
    app.use('*', async (c, next) => {
      c.set('env', env);
      await next();
    });

    app.get('/health', (c) => c.json({ ok: true }));
    app.route('/auth', authRoutes);
    app.route('/files', fileRoutes);

    app.use('*', requireLogin());
    app.route('/auth', sessionRoutes);
    app.route('/users', userRoutes);
    app.route('/srd', srdRoutes(env));
    app.route('/', narrationRoutes);
    app.route('/nas', storageRoutes);
    app.route('/characters', characterRoutes);
    app.route('/mesas', mesaRoutes);
    app.route('/', gridRoutes);

    app.onError((error, c) => {
      if (error instanceof HttpError) return c.json({ message: error.message, fields: error.fields }, error.status);
      if (error instanceof ZodError) return c.json({ message: 'Dados inválidos.', fields: fieldsOf(error) }, 400);
      if (error instanceof SyntaxError) return c.json({ message: 'JSON inválido.' }, 400);
      console.error(error);
      return c.json({ message: 'Erro interno.' }, 500);
    });
    return app;
  }
}
