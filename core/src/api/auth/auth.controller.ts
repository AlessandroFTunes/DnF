import { UserDomain } from '@dnf/domain/user';
import { UserRepository } from '../../user/user.repository';
import type { Ctx } from '../context';
import { HttpError, notFound } from '../errors';
import { verifyGoogleIdToken } from './google';
import { endSession, issueTicket, issueToken, startSession } from './session';

// Hash de mentira para o login gastar o mesmo tempo quando o email não existe (não revela quais emails têm conta).
const DUMMY_HASH = await Bun.password.hash('dnf-dummy-password', { algorithm: 'bcrypt', cost: 10 });

const NOT_UNIQUE = { email: { code: 'validation_not_unique', message: 'Já existe uma conta com esse email.' } };

/** Abre a sessão e devolve o token e o perfil. */
async function grant(c: Ctx, row: UserDomain.Row) {
  const token = startSession(c, await issueToken(c.get('env'), row.id));
  return c.json({ token, user: UserDomain.fromRow(row) });
}

/** Login, cadastro e sessão: `/auth/*`. */
export namespace AuthController {
  /**
   * Diz se já existe conta com o email, o primeiro nome dela e se ela só entra pelo Google (sem senha).
   * Nunca devolve o registro.
   */
  export async function emailExists(c: Ctx) {
    const { email } = UserDomain.EmailInput.parse(await c.req.json());
    const row = await UserRepository.byEmail(email);
    if (!row) return c.json({ exists: false });
    return c.json({ exists: true, firstName: UserDomain.firstName(row.name), google: !row.passwordHash && !!row.googleId });
  }

  /**
   * Entrar com Google: o cliente manda o ID token que recebeu do Google. A conta é achada pelo `sub` do Google;
   * na primeira vez, pelo email (o Google garante que é da pessoa), e o `sub` fica ligado a ela. Sem conta, cria.
   * Conta de email/senha que nunca teve o email confirmado perde a senha ao ser ligada: quem a criou pode não ser o
   * dono do email (alguém cadastra o email de outra pessoa antes dela). Daí em diante ela entra pelo Google.
   */
  export async function google(c: Ctx) {
    const { idToken } = UserDomain.GoogleLogin.parse(await c.req.json());
    const profile = await verifyGoogleIdToken(c.get('env'), idToken);

    const linked = await UserRepository.byGoogleId(profile.sub);
    if (linked) return grant(c, linked);

    const sameEmail = await UserRepository.byEmail(profile.email);
    if (sameEmail) {
      const link = { googleId: profile.sub, verified: true, ...(sameEmail.verified ? {} : { passwordHash: null }) };
      return grant(c, await UserRepository.update(sameEmail.id, link));
    }

    const name = profile.name || profile.email.split('@')[0]!.slice(0, 64);
    return grant(c, await UserRepository.create({ name, email: profile.email, googleId: profile.sub, verified: true }));
  }

  export async function signup(c: Ctx) {
    const input = UserDomain.SignUp.parse(await c.req.json());
    if (await UserRepository.byEmail(input.email)) throw new HttpError(400, 'Já existe uma conta com esse email.', NOT_UNIQUE);
    const passwordHash = await Bun.password.hash(input.password, { algorithm: 'bcrypt', cost: 10 });
    return grant(c, await UserRepository.create({ name: input.name, email: input.email, passwordHash }));
  }

  export async function login(c: Ctx) {
    const input = UserDomain.Login.parse(await c.req.json());
    const row = await UserRepository.byEmail(input.email);
    const ok = await Bun.password.verify(input.password, row?.passwordHash ?? DUMMY_HASH).catch(() => false);
    if (!row || !row.passwordHash || !ok) throw new HttpError(400, 'Email ou senha incorretos.');
    return grant(c, row);
  }

  export function logout(c: Ctx) {
    endSession(c);
    return c.json({ ok: true });
  }

  /** Renova o token e devolve o perfil (logado). */
  export async function refresh(c: Ctx) {
    const row = await UserRepository.byId(c.get('user').id);
    if (!row) throw notFound('Usuário');
    return grant(c, row);
  }

  /** Bilhete de 60 s para o `EventSource`, que não manda o cabeçalho `Authorization` (logado). */
  export async function ticket(c: Ctx) {
    return c.json({ ticket: await issueTicket(c.get('env'), c.get('user').id) });
  }
}
