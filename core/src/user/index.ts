import { UserDomain } from '@dnf/domain/user';
import { fn } from '../util/fn';
import { Http } from '../http';

/** Conta e sessão no app: chama a API (`core/src/api/user`, `core/src/api/auth`). Os schemas vêm do `UserDomain`. */
export namespace User {
  export const PASSWORD_MIN_LENGTH = UserDomain.PASSWORD_MIN_LENGTH;
  export const Preferences = UserDomain.Preferences;
  export type Preferences = UserDomain.Preferences;
  export const Info = UserDomain.Info;
  export type Info = UserDomain.Info;
  export const Patch = UserDomain.Patch;
  export const Email = UserDomain.Email;
  export const Password = UserDomain.Password;
  export const EmailLookup = UserDomain.EmailLookup;
  export type EmailLookup = UserDomain.EmailLookup;
  export const SignUp = UserDomain.SignUp;
  export const Login = UserDomain.Login;
  export const GoogleLogin = UserDomain.GoogleLogin;
  export type Granted = UserDomain.Granted;
  export const AVATAR_TYPES = UserDomain.AVATAR_TYPES;
  export const AVATAR_MAX_BYTES = UserDomain.AVATAR_MAX_BYTES;
  export const displayName = UserDomain.displayName;
  export const SessionInfo = UserDomain.SessionInfo;
  export type SessionInfo = UserDomain.SessionInfo;

  /** O avatar vem do servidor como caminho (`/files/avatars/…`); aqui vira o endereço completo. */
  function withAvatarURL(user: Info): Info {
    return { ...user, avatar: user.avatar ? Http.client().url(user.avatar) : null };
  }

  /** Guarda o login no `AuthStore` (o token vai para o Keychain; o perfil fica em memória). */
  function start({ token, user }: Granted): Info {
    const profile = withAvatarURL(user);
    Http.client().auth.save(token, profile);
    return profile;
  }

  export const create = fn(
    SignUp,
    async (input) => start(await Http.client().request<Granted>('/auth/signup', { method: 'POST', body: input })),
    { title: 'Create user', description: 'Sign up a new account with email and password, and log in.' },
  );

  export const login = fn(
    Login,
    async (input) => start(await Http.client().request<Granted>('/auth/login', { method: 'POST', body: input })),
    { title: 'Login', description: 'Authenticate with email and password.' },
  );

  export const loginWithGoogle = fn(
    GoogleLogin,
    async (input) => start(await Http.client().request<Granted>('/auth/google', { method: 'POST', body: input })),
    { title: 'Login with Google', description: 'Authenticate (or sign up) with a Google ID token.' },
  );

  /** Renova o token e o perfil. Quem decide o que fazer com um token recusado é o app (ver hook.session.ts). */
  export async function refresh(): Promise<Info> {
    return start(await Http.client().request<Granted>('/auth/refresh', { method: 'POST' }));
  }

  /** Encerra a sessão aqui e no servidor (o cookie da web é httpOnly: só ele consegue apagá-lo). */
  export async function logout(): Promise<void> {
    const http = Http.client();
    const hadToken = !!http.auth.token;
    http.auth.clear();
    if (hadToken) await http.request('/auth/logout', { method: 'POST' }).catch(() => {});
  }

  /**
   * Se já existe conta com o email e, se sim, o primeiro nome dela (para o "Bem-vindo de volta").
   * Rota aberta: o servidor devolve só isto.
   */
  export const lookupEmail = fn(
    UserDomain.EmailInput,
    async ({ email }) =>
      // Filtra de novo aqui: campo a mais que o servidor mande não passa para o app.
      EmailLookup.parse(await Http.client().request('/auth/email-exists', { method: 'POST', body: { email } })),
    { title: 'Look up email', description: 'Whether an account uses this email, and its first name.' },
  );

  /** Depois de mudar o próprio perfil, a sessão (que o app lê) passa a mostrar o perfil novo. */
  function keep(user: Info): Info {
    const profile = withAvatarURL(user);
    const auth = Http.client().auth;
    auth.save(auth.token, profile);
    return profile;
  }

  export const update = fn(
    Patch.extend({ id: Info.shape.id }),
    async ({ id, ...patch }) => keep(await Http.client().request<Info>(`/users/${id}`, { method: 'PATCH', body: patch })),
    { title: 'Update user', description: "Update a user's name, nickname or preferences (merged with the current)." },
  );

  /** Imagem do avatar: um `Blob` (web) ou o arquivo escolhido no celular (`uri`, `name` e `type`). */
  export type AvatarFile = Blob | { uri: string; name: string; type: string };

  /** Troca o avatar: o servidor guarda o arquivo (JPEG, PNG ou WebP, até 5 MB). */
  export async function setAvatar(id: string, file: AvatarFile): Promise<Info> {
    if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) throw new Error('Use uma imagem JPEG, PNG ou WebP.');
    if (file instanceof Blob && file.size > AVATAR_MAX_BYTES) throw new Error('A imagem passa de 5 MB.');
    const form = new FormData();
    // No React Native o FormData aceita o objeto { uri, name, type } no lugar de um Blob.
    form.append('avatar', file as Blob);
    return keep(await Http.client().request<Info>(`/users/${id}/avatar`, { method: 'PUT', body: form }));
  }

  export async function removeAvatar(id: string): Promise<Info> {
    return keep(await Http.client().request<Info>(`/users/${id}/avatar`, { method: 'DELETE' }));
  }

  /** Apaga a conta de quem está logado (personagens, mesas e grids dele vão junto) e encerra a sessão. */
  export const remove = fn(
    Info.shape.id,
    async (id) => {
      await Http.client().request<void>(`/users/${id}`, { method: 'DELETE' });
      Http.client().auth.clear();
    },
    { title: 'Delete user', description: 'Permanently delete the logged-in account.' },
  );

  // ---------------------------------------------------------------------------
  // Sessão

  /** Armazenamento seguro do dispositivo (Keychain/Keystore no mobile). Implementado por cada app. */
  export type SessionStorage = Http.Storage;

  /** Sessão atual, ou null se não há login válido. */
  export function session(): SessionInfo | null {
    const store = Http.client().auth as Http.AuthStore<Info>;
    const payload = store.isValid ? Http.tokenPayload(store.token) : null;
    if (!payload) return null;
    return { userID: payload.id, user: store.record, timeExpires: new Date(payload.exp * 1000).toISOString() };
  }

  /** AuthStore para passar ao `Http.init`: persiste só o token no `storage`. */
  export function createAuthStore(storage: SessionStorage): Http.AuthStore<Info> {
    return new Http.AuthStore<Info>(storage);
  }

  /**
   * Lê o token salvo no armazenamento seguro para a memória, sem falar com o servidor.
   * Quando e como renovar fica com o app (ver hook.session.ts no mobile).
   */
  export async function loadSession(): Promise<SessionInfo | null> {
    await Http.client().auth.load();
    return session();
  }
}
