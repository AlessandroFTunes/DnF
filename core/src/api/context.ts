import type { Context } from 'hono';

export type Env = Record<string, string | undefined>;

/** O que cada requisição carrega: o ambiente do servidor e, depois do login, o usuário. */
export type AppEnv = { Variables: { env: Env; user: { id: string } } };

/** Contexto que os controllers recebem (`c.get('env')`, `c.get('user')`, `c.req`). */
export type Ctx = Context<AppEnv>;

/** Parâmetro da rota. O roteador só chama o handler com ele preenchido; vazio cai no 404 do "não existe". */
export const param = (c: Ctx, name: string): string => c.req.param(name) ?? '';
