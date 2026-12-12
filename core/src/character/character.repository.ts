import { and, desc, eq, exists, or } from 'drizzle-orm';
import type { z } from 'zod';
import { CharacterDomain } from '@dnf/domain/character';
import type { Common } from '@dnf/domain/common';
import { Db } from '../db';
import { listing } from '../db/listing';

type Insert = typeof Db.tables.characters.$inferInsert;

/** Consultas da tabela `characters`. Sem regra: quem decide o que pode é o controller (`core/src/api/character`). */
export namespace CharacterRepository {
  const { characters, mesas, mesaMembers } = Db.tables;

  /** Os personagens do dono, paginados (o mestre também enxerga os da mesa dele, mas não nesta lista). */
  export function listOfOwner(
    ownerID: string,
    input: z.output<typeof CharacterDomain.ListQuery>,
  ): Promise<Common.Page<CharacterDomain.Info>> {
    return listing(
      {
        from: characters,
        where: eq(characters.ownerId, ownerID),
        columns: { name: characters.name, level: characters.level, timeCreated: characters.created, timeUpdated: characters.updated },
        fallback: [desc(characters.updated), characters.id],
        search: characters.name,
        serialize: CharacterDomain.fromRow,
      },
      input,
    );
  }

  /**
   * O personagem, se `userID` pode vê-lo: o dono sempre; o mestre de uma mesa em que ele está sentado, só para ler
   * (`write` = false). Sem direito, `null` (igual a "não existe").
   */
  export async function visibleTo(id: string, userID: string, write: boolean): Promise<CharacterDomain.Row | null> {
    const asGm = exists(
      Db.use()
        .select({ one: mesaMembers.id })
        .from(mesaMembers)
        .innerJoin(mesas, eq(mesas.id, mesaMembers.mesaId))
        .where(and(eq(mesaMembers.characterId, characters.id), eq(mesas.gmId, userID))),
    );
    const [row] = await Db.use()
      .select()
      .from(characters)
      .where(and(eq(characters.id, id), write ? eq(characters.ownerId, userID) : or(eq(characters.ownerId, userID), asGm)))
      .limit(1);
    return row ?? null;
  }

  export async function create(values: Insert): Promise<CharacterDomain.Row> {
    const [row] = await Db.use().insert(characters).values(values).returning();
    return row!;
  }

  export async function update(id: string, data: Partial<Insert>): Promise<CharacterDomain.Row> {
    const [row] = await Db.use().update(characters).set(data).where(eq(characters.id, id)).returning();
    return row!;
  }

  export async function remove(id: string): Promise<void> {
    await Db.use().delete(characters).where(eq(characters.id, id));
  }
}
