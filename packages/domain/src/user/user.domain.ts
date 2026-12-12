import { z } from 'zod';
import { Common } from '../common';
import { Examples } from '../examples';
import type { users } from './user.sql';

/** Conta de jogador ou mestre: schemas Zod e regras puras, sem banco nem HTTP. */
export namespace UserDomain {
  export const PASSWORD_MIN_LENGTH = 8;

  /** Ajustes do app, guardados no campo JSON `preferences`. Tudo liga por padrão; campo novo entra com padrão. */
  export const Preferences = z.object({
    narration: z.boolean().default(true).meta({ description: 'Spoken narration (narrator and Grande Sábio).' }),
    sounds: z.boolean().default(true).meta({ description: 'Sound effects (level-up celebration).' }),
  });
  export type Preferences = z.infer<typeof Preferences>;

  export const Info = z
    .object({
      id: z.string().meta({ description: Common.IdDescription, example: Examples.User.id }),
      email: z.string().meta({
        description: 'Login email. Empty when not visible to the requester (emailVisibility).',
      }),
      name: z.string().trim().min(1).max(64).meta({ description: 'Display name.' }),
      nickname: z.string().trim().max(32).meta({
        description: 'Nickname shown to other players instead of the name. Empty for none.',
      }),
      avatar: z.string().nullable().meta({ description: 'Avatar image URL, or null for none.' }),
      preferences: Preferences.meta({ description: 'Per-user app settings (narration, sounds…).' }),
      verified: z.boolean().meta({ description: 'Whether the email was confirmed.' }),
      timeCreated: z.iso.datetime().meta({ description: 'When it was created.' }),
      timeUpdated: z.iso.datetime().meta({ description: 'When it was last updated.' }),
    })
    .meta({
      ref: 'User',
      description: 'A player or game master account.',
      example: Examples.User,
    });
  export type Info = z.infer<typeof Info>;

  // Email e senha têm fluxos próprios (não passam pelo update do perfil).
  export const Patch = Info.pick({ name: true, nickname: true })
    // `.partial()` do Zod 4 ainda aplica os padrões (`{ sounds: false }` religaria a narração): campo ausente fica ausente.
    .extend({ preferences: z.object({ narration: z.boolean().optional(), sounds: z.boolean().optional() }) })
    .partial();

  // Normaliza antes de validar: o autocompletar do teclado costuma deixar espaço no fim.
  export const Email = z.string().trim().toLowerCase().pipe(z.email());
  export const Password = z.string().min(PASSWORD_MIN_LENGTH).max(71); // 71 = limite do bcrypt

  export const EmailInput = z.object({ email: Email });

  /** Resposta de `lookupEmail`: a rota só devolve isto, nunca o registro do usuário. */
  export const EmailLookup = z.object({
    exists: z.boolean(),
    firstName: z.string().nullable().optional(),
    /** A conta não tem senha: só entra pelo Google. */
    google: z.boolean().optional(),
  });
  export type EmailLookup = z.infer<typeof EmailLookup>;

  export const SignUp = z
    .object({
      name: Info.shape.name,
      email: Email,
      password: Password,
      passwordConfirm: z.string(),
    })
    .refine((data) => data.password === data.passwordConfirm, {
      path: ['passwordConfirm'],
      message: 'As senhas não conferem',
    });

  export const Login = z.object({ email: Email, password: z.string().min(1) });

  /** ID token que o Google entregou ao app (ou ao DM-Control). Quem confere é o servidor. */
  export const GoogleLogin = z.object({ idToken: z.string().min(20).max(8192) });

  /** O que o servidor devolve ao entrar: o token da sessão e o perfil (com o avatar como caminho da API). */
  export interface Granted {
    token: string;
    user: Info;
  }

  export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
  export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

  /** Como o jogador aparece para os outros: o apelido, ou o nome se não tiver. */
  export const displayName = (user: Pick<Info, 'name' | 'nickname'>) => user.nickname || user.name;

  /** Primeiro nome, para o "Bem-vindo de volta". */
  export const firstName = (name: string) => name.trim().split(/\s+/)[0] || null;

  /** Junta as preferências atuais com as que mudaram, para mudar uma sem perder as outras. */
  export const mergePreferences = (current: Preferences, patch: Partial<Preferences>) =>
    Preferences.parse({ ...current, ...patch });

  // O token em si fica de fora de propósito: não deve chegar na UI nem em logs.
  export const SessionInfo = z
    .object({
      userID: z.string().meta({ description: 'Id of the logged-in user (read from the token).' }),
      user: Info.nullable().meta({
        description: 'Profile from the server, or null until it is loaded (e.g. app opened offline).',
      }),
      timeExpires: z.iso.datetime().meta({ description: 'When the token expires.' }),
    })
    .meta({
      ref: 'Session',
      description: 'The current login session on this device.',
      example: {
        userID: Examples.User.id,
        user: Examples.User,
        timeExpires: '2026-11-03T05:24:30.000Z',
      },
    });
  export type SessionInfo = z.infer<typeof SessionInfo>;

  export type Row = typeof users.$inferSelect;

  /** Do banco para o formato do app. O avatar sai como caminho da API; o cliente monta o endereço completo. */
  export function fromRow(row: Row): Info {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      nickname: row.nickname,
      avatar: row.avatar ? `/files/avatars/${row.id}/${row.avatar}` : null,
      preferences: Preferences.catch(() => Preferences.parse({})).parse(row.preferences ?? {}),
      verified: row.verified,
      timeCreated: row.created.toISOString(),
      timeUpdated: row.updated.toISOString(),
    };
  }
}
