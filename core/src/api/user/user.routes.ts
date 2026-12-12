import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { UserController } from './user.controller';

/** Perfil do próprio usuário (exigem login). */
export const userRoutes = new Hono<AppEnv>()
  .get('/:id', UserController.get)
  .patch('/:id', UserController.update)
  .delete('/:id', UserController.remove)
  .put('/:id/avatar', UserController.setAvatar)
  .delete('/:id/avatar', UserController.removeAvatar);

/** Arquivos abertos (`/files/*`). */
export const fileRoutes = new Hono<AppEnv>().get('/avatars/:id/:file', UserController.avatarFile);
