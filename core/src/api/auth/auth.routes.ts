import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { AuthController } from './auth.controller';

/** Abertas: login, cadastro e saída. */
export const authRoutes = new Hono<AppEnv>()
  .post('/email-exists', AuthController.emailExists)
  .post('/google', AuthController.google)
  .post('/signup', AuthController.signup)
  .post('/login', AuthController.login)
  .post('/logout', AuthController.logout);

/** Exigem login: renovar o token e pedir o bilhete do SSE. */
export const sessionRoutes = new Hono<AppEnv>()
  .post('/refresh', AuthController.refresh)
  .post('/ticket', AuthController.ticket);
