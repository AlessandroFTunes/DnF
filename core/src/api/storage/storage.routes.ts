import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { StorageController } from './storage.controller';

export const storageRoutes = new Hono<AppEnv>().get('/*', StorageController.serve);
