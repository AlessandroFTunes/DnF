import { verifyWithJwks } from 'hono/jwt';
import type { HonoJsonWebKey } from 'hono/utils/jwt/jws';
import { HttpError } from '../errors';
import type { Env } from '../context';

/**
 * Login com Google: confere o ID token que o app ou o DM-Control recebeu do Google.
 * - assinatura RS256 com as chaves públicas do Google (JWKS, guardadas por 1 h);
 * - `iss` do Google, `exp` no futuro, `aud` igual a um dos nossos client IDs (`GOOGLE_CLIENT_IDS`, separados por vírgula:
 *   web, Android e iOS);
 * - `email_verified`: sem email confirmado pelo Google não dá para ligar a conta pelo email.
 * `GOOGLE_JWKS_URL` só existe para os testes apontarem para chaves falsas.
 */
export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
}

const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const KEYS_TTL_MS = 60 * 60 * 1000;
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

let cache: { url: string; keys: HonoJsonWebKey[]; at: number } | null = null;

async function googleKeys(url: string, fresh = false): Promise<HonoJsonWebKey[]> {
  if (!fresh && cache?.url === url && Date.now() - cache.at < KEYS_TTL_MS) return cache.keys;
  const res = await fetch(url);
  if (!res.ok) throw new HttpError(502, 'Não foi possível falar com o Google. Tente de novo.');
  const { keys } = (await res.json()) as { keys: HonoJsonWebKey[] };
  cache = { url, keys, at: Date.now() };
  return keys;
}

const googleClientIds = (env: Env) =>
  (env.GOOGLE_CLIENT_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean);

export async function verifyGoogleIdToken(env: Env, idToken: string): Promise<GoogleProfile> {
  const audiences = googleClientIds(env);
  if (!audiences.length) throw new HttpError(503, 'O login com Google não está configurado.');
  const url = env.GOOGLE_JWKS_URL || JWKS_URL;
  const check = async (fresh: boolean) =>
    verifyWithJwks(idToken, {
      keys: await googleKeys(url, fresh),
      allowedAlgorithms: ['RS256'],
      verification: { aud: audiences, iat: false },
    });

  // O Google troca as chaves de tempos em tempos: chave desconhecida busca a lista de novo, uma vez.
  const payload = await check(false)
    .catch(() => check(true))
    .catch(() => null);
  if (!payload) throw new HttpError(401, 'Login do Google inválido ou vencido.');

  const { sub, email, email_verified, name, iss } = payload as Record<string, unknown>;
  if (typeof iss !== 'string' || !ISSUERS.includes(iss) || typeof sub !== 'string' || typeof email !== 'string') {
    throw new HttpError(401, 'Login do Google inválido ou vencido.');
  }
  if (email_verified !== true && email_verified !== 'true') {
    throw new HttpError(403, 'Confirme o seu email no Google antes de entrar.');
  }
  return { sub, email: email.trim().toLowerCase(), name: typeof name === 'string' ? name.trim().slice(0, 64) : '' };
}
