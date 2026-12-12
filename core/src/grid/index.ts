import { GridDomain } from '@dnf/domain/grid';
import { fn } from '../util/fn';
import { Http } from '../http';

/**
 * Grid de combate no app (DM-Control): chama a API (`core/src/api/grid`); só o mestre da mesa lê e escreve.
 * Os schemas da grid e da cena vêm do `GridDomain`.
 */
export namespace Grid {
  export const MAP_EXTENSIONS = GridDomain.MAP_EXTENSIONS;
  export const Info = GridDomain.Info;
  export type Info = GridDomain.Info;
  export const Token = GridDomain.Token;
  export type Token = GridDomain.Token;
  export const Wall = GridDomain.Wall;
  export type Wall = GridDomain.Wall;
  export const Light = GridDomain.Light;
  export type Light = GridDomain.Light;
  export const Drawing = GridDomain.Drawing;
  export type Drawing = GridDomain.Drawing;
  export const Scene = GridDomain.Scene;
  export type Scene = GridDomain.Scene;
  export const parseScene = GridDomain.parseScene;
  export const Create = GridDomain.Create;
  export const Patch = GridDomain.Patch;
  export const SceneBody = GridDomain.SceneBody;

  /** `null` quando a grid não existe ou o usuário não é o mestre da mesa dela. */
  const orNull = (error: unknown) => {
    if (error instanceof Http.ApiError && error.status === 404) return null;
    throw error;
  };

  export const create = fn(
    Create.extend({ mesaID: Info.shape.mesaID }),
    ({ mesaID, ...body }) => Http.client().request<Info>(`/mesas/${mesaID}/grids`, { method: 'POST', body }),
    { title: 'Create grid', description: 'Create a battle map with an image already stored in the NAS.' },
  );

  export const list = fn(
    Info.shape.mesaID,
    (mesaID) => Http.client().request<Info[]>(`/mesas/${mesaID}/grids`),
    { title: 'List grids', description: 'Battle maps of a table, most recently changed first.' },
  );

  export const fromID = fn(
    Info.shape.id,
    (id) => Http.client().request<Info>(`/grids/${id}`).catch(orNull),
    { title: 'Get grid', description: 'Fetch a single grid by id.' },
  );

  export const update = fn(
    Patch.extend({ id: Info.shape.id }),
    ({ id, ...body }) => Http.client().request<Info>(`/grids/${id}`, { method: 'PATCH', body }),
    { title: 'Update grid', description: "Rename a grid or swap its map image." },
  );

  export const remove = fn(
    Info.shape.id,
    (id) => Http.client().request<void>(`/grids/${id}`, { method: 'DELETE' }),
    { title: 'Delete grid', description: 'Delete a grid and its scene.' },
  );

  //-----------------------------------------------------------------------------------
  // Cena

  /** A cena da grid; uma grid nova ainda não tem registro e volta com os padrões. */
  export const scene = fn(
    Info.shape.id,
    async (gridID): Promise<Scene> => {
      const { scene } = await Http.client().request<{ scene: unknown }>(`/grids/${gridID}/scene`);
      return parseScene(scene);
    },
    { title: 'Get scene', description: 'Tokens, walls, lights, drawings and fog of a grid.' },
  );

  /** Troca a cena inteira (valida antes de gravar). */
  export const saveScene = fn(
    SceneBody.extend({ gridID: Info.shape.id }),
    async ({ gridID, scene }) => {
      await Http.client().request<void>(`/grids/${gridID}/scene`, { method: 'PUT', body: { scene } });
      return scene;
    },
    { title: 'Save scene', description: 'Replace the whole scene of a grid.' },
  );
}

export * from './visibility';
