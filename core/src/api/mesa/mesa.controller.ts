import { streamSSE } from 'hono/streaming';
import { MesaDomain } from '@dnf/domain/mesa';
import { CharacterRepository } from '../../character/character.repository';
import { MesaRepository } from '../../mesa/mesa.repository';
import { UserRepository } from '../../user/user.repository';
import { param, type Ctx } from '../context';
import { HttpError, notFound } from '../errors';
import { publish, subscribe } from '../realtime';

/** Mesas: `/mesas`. Quem não pode ver a mesa recebe 404, igual a "não existe". */
export namespace MesaController {
  /** A mesa e o papel de quem pergunta: o mestre, um jogador sentado nela ou ninguém (então `null`). */
  export async function access(mesaID: string, userID: string): Promise<{ mesa: MesaDomain.Row; role: 'gm' | 'member' } | null> {
    const mesa = await MesaRepository.byId(mesaID);
    if (!mesa) return null;
    if (mesa.gmId === userID) return { mesa, role: 'gm' };
    return (await MesaRepository.isMember(mesaID, userID)) ? { mesa, role: 'member' } : null;
  }

  /** Só o mestre muda a mesa; quem não pode nem a vê (404). */
  export async function asGm(mesaID: string, userID: string): Promise<MesaDomain.Row> {
    const found = await access(mesaID, userID);
    if (found?.role !== 'gm') throw notFound('Mesa');
    return found.mesa;
  }

  async function visible(c: Ctx) {
    const found = await access(param(c, 'id'), c.get('user').id);
    if (!found) throw notFound('Mesa');
    return found;
  }

  export async function list(c: Ctx) {
    const input = MesaDomain.ListQuery.parse(c.req.query());
    return c.json(await MesaRepository.listOf(c.get('user').id, input));
  }

  export async function create(c: Ctx) {
    const input = MesaDomain.Create.parse(await c.req.json());
    // O código é único: se por azar repetir, sorteia outro.
    for (let attempt = 0; ; attempt++) {
      try {
        const row = await MesaRepository.create({ ...input, gmId: c.get('user').id, inviteCode: MesaDomain.newInviteCode() });
        return c.json(MesaDomain.fromRow(row), 201);
      } catch (error) {
        if (attempt >= 4 || !String(error).includes('invite_code')) throw error;
      }
    }
  }

  export async function byCode(c: Ctx) {
    const code = MesaDomain.InviteCode.safeParse(param(c, 'code'));
    const row = code.success ? await MesaRepository.byInviteCode(code.data) : null;
    if (!row) throw notFound('Mesa');
    return c.json(MesaDomain.fromRow(row));
  }

  export async function ofCharacter(c: Ctx) {
    const rows = await MesaRepository.ofCharacter(param(c, 'characterID'), c.get('user').id);
    return c.json(rows.map((row) => ({ memberID: row.memberID, mesa: MesaDomain.fromRow(row.mesa) })));
  }

  export async function join(c: Ctx) {
    const userID = c.get('user').id;
    const input = MesaDomain.JoinInput.parse(await c.req.json());
    const mesa = await MesaRepository.byInviteCode(input.inviteCode);
    if (!mesa) throw notFound('Mesa');
    const character = await CharacterRepository.visibleTo(input.characterID, userID, true);
    if (!character) throw new HttpError(400, 'Personagem inválido.', { characterID: { code: 'validation_invalid', message: 'Personagem inválido.' } });
    if (character.edition !== mesa.edition) throw new HttpError(400, 'O personagem é de outra edição.');
    if (await MesaRepository.hasCharacter(mesa.id, character.id)) throw new HttpError(400, 'O personagem já está nesta mesa.');

    const member = await MesaRepository.addMember({ mesaId: mesa.id, userId: userID, characterId: character.id });
    const player = await UserRepository.byId(userID);
    publish(mesa.id);
    return c.json(MesaDomain.memberFromRows(member, character, player!), 201);
  }

  /** O próprio jogador sai, ou o mestre remove alguém. */
  export async function removeMember(c: Ctx) {
    const userID = c.get('user').id;
    const row = await MesaRepository.memberWithGm(param(c, 'memberID'));
    if (!row || (row.userId !== userID && row.gmId !== userID)) throw notFound('Jogador');
    await MesaRepository.removeMember(row.id);
    publish(row.mesaId);
    return c.body(null, 204);
  }

  export async function get(c: Ctx) {
    return c.json(MesaDomain.fromRow((await visible(c)).mesa));
  }

  export async function update(c: Ctx) {
    const patch = MesaDomain.Patch.parse(await c.req.json());
    const mesa = await asGm(param(c, 'id'), c.get('user').id);
    const row = await MesaRepository.update(mesa.id, patch);
    publish(mesa.id);
    return c.json(MesaDomain.fromRow(row));
  }

  export async function remove(c: Ctx) {
    const mesa = await asGm(param(c, 'id'), c.get('user').id);
    await MesaRepository.remove(mesa.id);
    publish(mesa.id);
    return c.body(null, 204);
  }

  /** Troca o código de convite; o antigo para de funcionar. Quem já entrou continua. */
  export async function newInviteCode(c: Ctx) {
    const mesa = await asGm(param(c, 'id'), c.get('user').id);
    const row = await MesaRepository.update(mesa.id, { inviteCode: MesaDomain.newInviteCode() });
    publish(mesa.id);
    return c.json(MesaDomain.fromRow(row));
  }

  /** Mestre: todos os jogadores e personagens. Jogador: só a própria entrada. */
  export async function members(c: Ctx) {
    const { mesa, role } = await visible(c);
    return c.json(await MesaRepository.members(mesa.id, role === 'gm' ? undefined : c.get('user').id));
  }

  /** Avisos da mesa (SSE). Quem pode ver a mesa recebe `change` quando ela, os membros ou um personagem dela mudam. */
  export async function events(c: Ctx) {
    const { mesa } = await visible(c);
    return streamSSE(c, async (stream) => {
      const stop = subscribe(mesa.id, () => void stream.writeSSE({ event: 'change', data: '1' }).catch(() => {}));
      stream.onAbort(stop);
      await stream.writeSSE({ event: 'open', data: '1' });
      while (!stream.aborted && !stream.closed) {
        await stream.sleep(25_000);
        await stream.writeSSE({ event: 'ping', data: '1' }).catch(() => {});
      }
      stop();
    });
  }
}
