import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { GridController } from './grid.controller';

export const gridRoutes = new Hono<AppEnv>()
  .get('/mesas/:mesaID/grids', GridController.list)
  .post('/mesas/:mesaID/grids', GridController.create)
  .get('/grids/:id', GridController.get)
  .patch('/grids/:id', GridController.update)
  .delete('/grids/:id', GridController.remove)
  .get('/grids/:id/scene', GridController.scene)
  .put('/grids/:id/scene', GridController.saveScene);
