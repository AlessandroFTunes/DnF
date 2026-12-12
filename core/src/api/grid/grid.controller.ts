import { GridDomain } from '@dnf/domain/grid';
import { GridRepository } from '../../grid/grid.repository';
import { param, type Ctx } from '../context';
import { notFound } from '../errors';
import { MesaController } from '../mesa/mesa.controller';

/** Só o mestre da mesa lê e escreve nas grids dela; quem não pode recebe 404 (igual a "não existe"). */
async function asGm(c: Ctx): Promise<GridDomain.Row> {
  const grid = await GridRepository.byId(param(c, 'id'));
  const found = grid && (await MesaController.access(grid.mesaId, c.get('user').id));
  if (!grid || found?.role !== 'gm') throw notFound('Grid');
  return grid;
}

const gmMesaID = async (c: Ctx) => (await MesaController.asGm(param(c, 'mesaID'), c.get('user').id)).id;

/** Grids de combate: `/mesas/:mesaID/grids` e `/grids/:id`. */
export namespace GridController {
  export async function list(c: Ctx) {
    const rows = await GridRepository.listOfMesa(await gmMesaID(c));
    return c.json(rows.map(GridDomain.fromRow));
  }

  export async function create(c: Ctx) {
    const body = GridDomain.Create.parse(await c.req.json());
    const row = await GridRepository.create({ ...body, mesaId: await gmMesaID(c) });
    return c.json(GridDomain.fromRow(row), 201);
  }

  export async function get(c: Ctx) {
    return c.json(GridDomain.fromRow(await asGm(c)));
  }

  export async function update(c: Ctx) {
    const patch = GridDomain.Patch.parse(await c.req.json());
    const grid = await asGm(c);
    return c.json(GridDomain.fromRow(await GridRepository.update(grid.id, patch)));
  }

  export async function remove(c: Ctx) {
    const grid = await asGm(c);
    await GridRepository.remove(grid.id);
    return c.body(null, 204);
  }

  /** A cena da grid; uma grid nova ainda não tem registro (`scene: null`). */
  export async function scene(c: Ctx) {
    const grid = await asGm(c);
    return c.json({ scene: await GridRepository.scene(grid.id) });
  }

  export async function saveScene(c: Ctx) {
    const { scene } = GridDomain.SceneBody.parse(await c.req.json());
    const grid = await asGm(c);
    await GridRepository.saveScene(grid.id, scene);
    return c.body(null, 204);
  }
}
