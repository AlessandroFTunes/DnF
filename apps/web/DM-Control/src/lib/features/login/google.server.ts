import { redirect, type RequestEvent } from '@sveltejs/kit';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } from '$app/env/private';
import { User } from '@dnf/core/user';

/**
 * Entrar com Google no DM-Control (OAuth 2.0 com código de autorização + PKCE, tudo no servidor).
 *
 * 1. `/login/google`: sorteia `state`, `nonce` e o `code_verifier`, guarda os três num cookie httpOnly de 10 min e
 *    manda a pessoa para o Google.
 * 2. `/login/google/callback`: o Google volta com `code` e `state`. Confere o `state` (contra CSRF), troca o código
 *    pelo ID token (com a chave secreta e o `code_verifier`), confere o `nonce` e entrega o ID token à API
 *    (`User.loginWithGoogle`), que confere a assinatura e devolve a sessão. O `hooks.server.ts` grava o cookie.
 *
 * O ID token nunca passa pelo navegador: chega direto do Google ao servidor.
 */
const COOKIE = 'dnf_google';
const HOME = '/inicio';
const FAIL = '/login?erro=google';
const AUTHORIZE = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';

const random = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
const sha256 = async (text: string) =>
	Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toString('base64url');
const callbackUrl = (event: RequestEvent) => `${event.url.origin}/login/google/callback`;

export async function startGoogleLogin(event: RequestEvent): Promise<never> {
	if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) redirect(303, FAIL);
	const pending = { state: random(), nonce: random(), verifier: random() };
	event.cookies.set(COOKIE, JSON.stringify(pending), {
		path: '/login/google',
		httpOnly: true,
		sameSite: 'lax', // o Google volta por um redirecionamento de outro site: `strict` não mandaria o cookie
		secure: event.url.protocol === 'https:',
		maxAge: 600
	});
	const url = new URL(AUTHORIZE);
	url.search = new URLSearchParams({
		client_id: GOOGLE_CLIENT_ID,
		redirect_uri: callbackUrl(event),
		response_type: 'code',
		scope: 'openid email profile',
		state: pending.state,
		nonce: pending.nonce,
		code_challenge: await sha256(pending.verifier),
		code_challenge_method: 'S256',
		prompt: 'select_account'
	}).toString();
	redirect(303, url.toString());
}

export async function finishGoogleLogin(event: RequestEvent): Promise<never> {
	const saved = event.cookies.get(COOKIE);
	event.cookies.delete(COOKIE, { path: '/login/google' });
	const pending = saved ? (JSON.parse(saved) as { state: string; nonce: string; verifier: string }) : null;
	const code = event.url.searchParams.get('code');
	// Sem cookie, `state` diferente, pessoa que cancelou (`?error=access_denied`) ou falta de configuração.
	if (!pending || !code || event.url.searchParams.get('state') !== pending.state || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
		redirect(303, FAIL);
	}

	const idToken = await exchange(event, code, pending.verifier).catch((failure) => {
		console.error('[login google]', failure);
		return null;
	});
	if (!idToken || nonceOf(idToken) !== pending.nonce) redirect(303, FAIL);

	try {
		// Dentro do `Http.scope` da requisição: o token fica no cliente desta pessoa e o hook o põe no cookie.
		await User.loginWithGoogle.force({ idToken });
	} catch (failure) {
		console.error('[login google]', failure);
		redirect(303, FAIL);
	}
	redirect(303, HOME);
}

async function exchange(event: RequestEvent, code: string, verifier: string): Promise<string> {
	const res = await fetch(TOKEN, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			code,
			client_id: GOOGLE_CLIENT_ID!,
			client_secret: GOOGLE_CLIENT_SECRET!,
			redirect_uri: callbackUrl(event),
			grant_type: 'authorization_code',
			code_verifier: verifier
		})
	});
	if (!res.ok) throw new Error(`O Google recusou o código (${res.status}): ${await res.text()}`);
	const { id_token } = (await res.json()) as { id_token?: string };
	if (!id_token) throw new Error('O Google não mandou o id_token.');
	return id_token;
}

/** Lê o `nonce` do ID token. A assinatura quem confere é a API; aqui só se compara com o que foi sorteado. */
function nonceOf(idToken: string): string | undefined {
	try {
		return JSON.parse(Buffer.from(idToken.split('.')[1]!, 'base64url').toString()).nonce;
	} catch {
		return undefined;
	}
}
