import { and, asc, desc, eq, inArray, or } from 'drizzle-orm';
import type { z } from 'zod';
import type { Common } from '@dnf/domain/common';
import { MesaDomain } from '@dnf/domain/mesa';
import { Db } from '../db';
import { listing } from '../db/listing';

type Insert = typeof Db.tables.mesas.$inferInsert;
type MemberInsert = typeof Db.tables.mesaMembers.$inferInsert;

/** Consultas das tabelas `mesas` e `mesa_members`. Sem regra: quem decide o que pode é o controller (`core/src/api/mesa`). */
export namespace MesaRepository {
  const { mesas, mesaMembers, characters, users } = Db.tables;

  /** Mesas que o usuário mestra ou em que joga, paginadas. */
  export function listOf(userID: string, input: z.output<typeof MesaDomain.ListQuery>): Promise<Common.Page<MesaDomain.Info>> {
    const seated = Db.use().select({ id: mesaMembers.mesaId }).from(mesaMembers).where(eq(mesaMembers.userId, userID));
    return listing(
      {
        from: mesas,
        where: or(eq(mesas.gmId, userID), inArray(mesas.id, seated)),
        columns: { name: mesas.name, timeCreated: mesas.created, timeUpdated: mesas.updated },
        fallback: [desc(mesas.updated), mesas.id],
        search: mesas.name,
        serialize: MesaDomain.fromRow,
      },
      input,
    );
  }

  export async function byId(id: string): Promise<MesaDomain.Row | null> {
    const [row] = await Db.use().select().from(mesas).where(eq(mesas.id, id)).limit(1);
    return row ?? null;
  }

  export async function byInviteCode(code: string): Promise<MesaDomain.Row | null> {
    const [row] = await Db.use().select().from(mesas).where(eq(mesas.inviteCode, code)).limit(1);
    return row ?? null;
  }

  /** Se o usuário tem um personagem sentado na mesa. */
  export async function isMember(mesaID: string, userID: string): Promise<boolean> {
    const [row] = await Db.use()
      .select({ id: mesaMembers.id })
      .from(mesaMembers)
      .where(and(eq(mesaMembers.mesaId, mesaID), eq(mesaMembers.userId, userID)))
      .limit(1);
    return !!row;
  }

  export async function hasCharacter(mesaID: string, characterID: string): Promise<boolean> {
    const [row] = await Db.use()
      .select({ id: mesaMembers.id })
      .from(mesaMembers)
      .where(and(eq(mesaMembers.mesaId, mesaID), eq(mesaMembers.characterId, characterID)))
      .limit(1);
    return !!row;
  }

  /** Mesas em que o personagem está, vistas pelo dono dele ou pelo mestre de cada uma. */
  export async function ofCharacter(characterID: string, userID: string) {
    return Db.use()
      .select({ memberID: mesaMembers.id, mesa: mesas })
      .from(mesaMembers)
      .innerJoin(mesas, eq(mesas.id, mesaMembers.mesaId))
      .where(and(eq(mesaMembers.characterId, characterID), or(eq(mesaMembers.userId, userID), eq(mesas.gmId, userID))))
      .orderBy(asc(mesaMembers.created), asc(mesaMembers.id));
  }

  /** Ids das mesas em que o personagem está sentado (para avisar todas quando ele muda). */
  export async function idsOfCharacter(characterID: string): Promise<string[]> {
    const rows = await Db.use().select({ mesaId: mesaMembers.mesaId }).from(mesaMembers).where(eq(mesaMembers.characterId, characterID));
    return rows.map((row) => row.mesaId);
  }

  export async function create(values: Insert): Promise<MesaDomain.Row> {
    const [row] = await Db.use().insert(mesas).values(values).returning();
    return row!;
  }

  export async function update(id: string, data: Partial<Insert>): Promise<MesaDomain.Row> {
    const [row] = await Db.use().update(mesas).set(data).where(eq(mesas.id, id)).returning();
    return row!;
  }

  export async function remove(id: string): Promise<void> {
    await Db.use().delete(mesas).where(eq(mesas.id, id));
  }

  export async function addMember(values: MemberInsert): Promise<MesaDomain.MemberRow> {
    const [row] = await Db.use().insert(mesaMembers).values(values).returning();
    return row!;
  }

  /** A entrada do jogador, com o mestre da mesa (para saber quem pode tirá-la). */
  export async function memberWithGm(memberID: string) {
    const [row] = await Db.use()
      .select({ id: mesaMembers.id, userId: mesaMembers.userId, mesaId: mesaMembers.mesaId, gmId: mesas.gmId })
      .from(mesaMembers)
      .innerJoin(mesas, eq(mesas.id, mesaMembers.mesaId))
      .where(eq(mesaMembers.id, memberID))
      .limit(1);
    return row ?? null;
  }

  export async function removeMember(memberID: string): Promise<void> {
    await Db.use().delete(mesaMembers).where(eq(mesaMembers.id, memberID));
  }

  /** Jogadores da mesa com personagem e conta; `onlyUserID` deixa só as entradas desse usuário. */
  export async function members(mesaID: string, onlyUserID?: string): Promise<MesaDomain.Member[]> {
    const rows = await Db.use()
      .select({ member: mesaMembers, character: characters, player: users })
      .from(mesaMembers)
      .innerJoin(characters, eq(characters.id, mesaMembers.characterId))
      .innerJoin(users, eq(users.id, mesaMembers.userId))
      .where(and(eq(mesaMembers.mesaId, mesaID), onlyUserID ? eq(mesaMembers.userId, onlyUserID) : undefined))
      .orderBy(asc(mesaMembers.created), asc(mesaMembers.id));
    return rows.map((row) => MesaDomain.memberFromRows(row.member, row.character, row.player));
  }
}
