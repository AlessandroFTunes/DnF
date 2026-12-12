import { finishGoogleLogin } from '#lib/features/login/google.server';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => finishGoogleLogin(event);
