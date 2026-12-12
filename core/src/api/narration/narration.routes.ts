import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { NarrationController } from './narration.controller';

export const narrationRoutes = new Hono<AppEnv>().get('/tts', NarrationController.narrator).get('/tts/sage', NarrationController.sage);
