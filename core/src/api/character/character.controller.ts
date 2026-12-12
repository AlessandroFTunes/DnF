import { CharacterDomain } from '@dnf/domain/character';
import { CharacterRepository } from '../../character/character.repository';
import { MesaRepository } from '../../mesa/mesa.repository';
import { param, type Ctx } from '../context';
import { notFound } from '../errors';
import { publish } from '../realtime';

/** O dono vê e muda; o mestre de uma mesa em que o personagem está sentado só vê. Sem direito, 404. */
async function visible(c: Ctx, write: boolean): Promise<CharacterDomain.Row> {
  const row = await CharacterRepository.visibleTo(param(c, 'id'), c.get('user').id, write);
  if (!row) throw notFound('Personagem');
  return row;
}

/** Avisa as mesas em que o personagem está sentado. */
const notifyMesas = (mesaIDs: string[]) => mesaIDs.forEach(publish);

/** Personagens: `/characters`. */
export namespace CharacterController {
  export async function list(c: Ctx) {
    const input = CharacterDomain.ListQuery.parse(c.req.query());
    return c.json(await CharacterRepository.listOfOwner(c.get('user').id, input));
  }

  export async function create(c: Ctx) {
    const input = CharacterDomain.Create.parse(await c.req.json());
    const row = await CharacterRepository.create({ ...input, level: CharacterDomain.levelOf(input.classes), ownerId: c.get('user').id });
    return c.json(CharacterDomain.fromRow(row), 201);
  }

  export async function get(c: Ctx) {
    return c.json(CharacterDomain.fromRow(await visible(c, false)));
  }

  export async function update(c: Ctx) {
    const patch = CharacterDomain.PatchBody.parse(await c.req.json());
    const current = CharacterDomain.fromRow(await visible(c, true));
    const row = await CharacterRepository.update(current.id, CharacterDomain.merge(current, patch));
    notifyMesas(await MesaRepository.idsOfCharacter(current.id));
    return c.json(CharacterDomain.fromRow(row));
  }

  export async function remove(c: Ctx) {
    const row = await visible(c, true);
    const mesaIDs = await MesaRepository.idsOfCharacter(row.id);
    await CharacterRepository.remove(row.id);
    notifyMesas(mesaIDs);
    return c.body(null, 204);
  }
}
