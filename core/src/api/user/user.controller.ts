import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { UserDomain } from '@dnf/domain/user';
import { Nas } from '../../storage';
import { UserRepository } from '../../user/user.repository';
import { endSession } from '../auth/session';
import { param, type Ctx, type Env } from '../context';
import { HttpError, notFound } from '../errors';

/** Pasta dos arquivos enviados pelos usuários (avatares). `FILES_DIR`, padrão `./files`. */
const filesRoot = (env: Env) => resolve(env.FILES_DIR || './files');
const avatarDir = (env: Env, id: string) => join(filesRoot(env), 'avatars', id);

const AVATAR_CONTENT_TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** O perfil é só do próprio usuário: o de outro é 404, igual a "não existe". */
async function own(c: Ctx): Promise<UserDomain.Row> {
  const id = param(c, 'id');
  const row = id === c.get('user').id ? await UserRepository.byId(id) : null;
  if (!row) throw notFound('Usuário');
  return row;
}

/** Perfil (`/users/:id`) e avatares (`/files/avatars/*`). */
export namespace UserController {
  export async function get(c: Ctx) {
    return c.json(UserDomain.fromRow(await own(c)));
  }

  export async function update(c: Ctx) {
    const patch = UserDomain.Patch.parse(await c.req.json());
    const current = await own(c);
    const data: Partial<UserDomain.Row> = {};
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.nickname !== undefined) data.nickname = patch.nickname;
    // As preferências são um JSON só: junta com as atuais para mudar uma sem perder as outras.
    if (patch.preferences) data.preferences = UserDomain.mergePreferences(UserDomain.fromRow(current).preferences, patch.preferences);
    return c.json(UserDomain.fromRow(await UserRepository.update(current.id, data)));
  }

  export async function remove(c: Ctx) {
    const current = await own(c);
    await rm(avatarDir(c.get('env'), current.id), { recursive: true, force: true });
    await UserRepository.remove(current.id);
    endSession(c);
    return c.body(null, 204);
  }

  export async function setAvatar(c: Ctx) {
    const current = await own(c);
    const file = (await c.req.parseBody())['avatar'];
    if (!(file instanceof File)) throw new HttpError(400, 'Envie a imagem no campo "avatar".');
    if (file.size > UserDomain.AVATAR_MAX_BYTES) throw new HttpError(413, 'A imagem passa de 5 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    // O tipo vem dos primeiros bytes do arquivo, não do que o cliente disse.
    const type = Nas.detectType(bytes);
    if (!type || !(UserDomain.AVATAR_TYPES as readonly string[]).includes(type)) throw new HttpError(415, 'Use uma imagem JPEG, PNG ou WebP.');
    const name = `${crypto.randomUUID()}.${Nas.extensionOf(type)}`;

    const dir = avatarDir(c.get('env'), current.id);
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, name), bytes);
    return c.json(UserDomain.fromRow(await UserRepository.update(current.id, { avatar: name })));
  }

  export async function removeAvatar(c: Ctx) {
    const current = await own(c);
    await rm(avatarDir(c.get('env'), current.id), { recursive: true, force: true });
    return c.json(UserDomain.fromRow(await UserRepository.update(current.id, { avatar: null })));
  }

  /** Avatares: o endereço não tem como ser adivinhado (nome aleatório por envio), então a leitura é aberta. */
  export async function avatarFile(c: Ctx) {
    const id = param(c, 'id');
    const file = param(c, 'file');
    const type = AVATAR_CONTENT_TYPES[file.split('.').pop()?.toLowerCase() ?? ''];
    if (!type || !/^[\w-]+$/.test(id) || !/^[\w][\w.-]*$/.test(file) || file.includes('..')) throw notFound('Arquivo');
    const data = await Bun.file(join(avatarDir(c.get('env'), id), file)).bytes().catch(() => null);
    if (!data) throw notFound('Arquivo');
    return c.body(new Blob([data as BlobPart]), 200, {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
  }
}
