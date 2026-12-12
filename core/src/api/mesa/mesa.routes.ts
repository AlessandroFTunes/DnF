import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { MesaController } from './mesa.controller';

// Rotas fixas antes de `/:id`.
export const mesaRoutes = new Hono<AppEnv>()
  .get('/', MesaController.list)
  .post('/', MesaController.create)
  .get('/by-code/:code', MesaController.byCode)
  .get('/of-character/:characterID', MesaController.ofCharacter)
  .post('/join', MesaController.join)
  .delete('/members/:memberID', MesaController.removeMember)
  .get('/:id', MesaController.get)
  .patch('/:id', MesaController.update)
  .delete('/:id', MesaController.remove)
  .post('/:id/invite-code', MesaController.newInviteCode)
  .get('/:id/members', MesaController.members)
  .get('/:id/events', MesaController.events);
