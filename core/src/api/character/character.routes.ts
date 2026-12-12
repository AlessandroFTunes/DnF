import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { CharacterController } from './character.controller';

export const characterRoutes = new Hono<AppEnv>()
  .get('/', CharacterController.list)
  .post('/', CharacterController.create)
  .get('/:id', CharacterController.get)
  .patch('/:id', CharacterController.update)
  .delete('/:id', CharacterController.remove);
