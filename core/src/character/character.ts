import { CharacterDomain } from '@dnf/domain/character';
import type { Common } from '@dnf/domain/common';
import { fn } from '../util/fn';
import { Http } from '../http';

/** Personagens no app: chama a API (`core/src/api/character`). Os schemas e as regras vêm do `CharacterDomain`. */
export namespace Character {
  export const Info = CharacterDomain.Info;
  export type Info = CharacterDomain.Info;
  export const Create = CharacterDomain.Create;
  export const ListQuery = CharacterDomain.ListQuery;
  const Patch = CharacterDomain.Patch;

  export const create = fn(
    Create,
    (input) => Http.client().request<Info>('/characters', { method: 'POST', body: input }),
    { title: 'Create character', description: 'Create a character owned by the logged-in user.' },
  );

  export const list = fn(
    ListQuery,
    (input) => Http.client().request<Common.Page<Info>>('/characters', { query: input }),
    {
      title: 'List characters',
      description: "List the logged-in user's characters. Paginated.",
    },
  );

  export const fromID = fn(
    Info.shape.id,
    (id) =>
      Http.client()
        .request<Info>(`/characters/${id}`)
        .catch((error: unknown) => {
          if (error instanceof Http.ApiError && error.status === 404) return null;
          throw error;
        }),
    { title: 'Get character', description: 'Fetch a single character by id.' },
  );

  export const update = fn(
    Patch,
    ({ id, ...patch }) => Http.client().request<Info>(`/characters/${id}`, { method: 'PATCH', body: patch }),
    {
      title: 'Update character',
      description: 'Update a character sheet. Sections (combat, equipment…) merge with the current values.',
    },
  );

  export const remove = fn(
    Info.shape.id,
    (id) => Http.client().request<void>(`/characters/${id}`, { method: 'DELETE' }),
    { title: 'Delete character', description: 'Permanently delete a character.' },
  );
}
