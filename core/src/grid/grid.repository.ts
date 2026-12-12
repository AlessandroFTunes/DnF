import { desc, eq } from 'drizzle-orm';
import type { GridDomain } from '@dnf/domain/grid';
import { Db } from '../db';

type Insert = typeof Db.tables.grids.$inferInsert;

/** Consultas das tabelas `grids` e `grid_scenes`. Sem regra: quem decide o que pode é o controller (`core/src/api/grid`). */
export namespace GridRepository {
  const { grids, gridScenes } = Db.tables;

  export async function byId(id: string): Promise<GridDomain.Row | null> {
    const [row] = await Db.use().select().from(grids).where(eq(grids.id, id)).limit(1);
    return row ?? null;
  }

  /** As grids da mesa, a mexida por último primeiro. */
  export function listOfMesa(mesaID: string): Promise<GridDomain.Row[]> {
    return Db.use().select().from(grids).where(eq(grids.mesaId, mesaID)).orderBy(desc(grids.updated), grids.id);
  }

  export async function create(values: Insert): Promise<GridDomain.Row> {
    const [row] = await Db.use().insert(grids).values(values).returning();
    return row!;
  }

  export async function update(id: string, data: Partial<Insert>): Promise<GridDomain.Row> {
    const [row] = await Db.use().update(grids).set(data).where(eq(grids.id, id)).returning();
    return row!;
  }

  export async function remove(id: string): Promise<void> {
    await Db.use().delete(grids).where(eq(grids.id, id));
  }

  /** O JSON da cena, ou `null` se a grid ainda não tem uma. */
  export async function scene(gridID: string): Promise<unknown> {
    const [row] = await Db.use().select({ data: gridScenes.data }).from(gridScenes).where(eq(gridScenes.gridId, gridID)).limit(1);
    return row?.data ?? null;
  }

  /** Grava a cena (cria o registro na primeira vez) e sobe a grid na lista (mais recente primeiro). */
  export async function saveScene(gridID: string, data: GridDomain.Scene): Promise<void> {
    const db = Db.use();
    const [current] = await db.select({ id: gridScenes.id }).from(gridScenes).where(eq(gridScenes.gridId, gridID)).limit(1);
    if (current) await db.update(gridScenes).set({ data }).where(eq(gridScenes.id, current.id));
    else await db.insert(gridScenes).values({ gridId: gridID, data });
    await db.update(grids).set({ updated: new Date() }).where(eq(grids.id, gridID));
  }
}
