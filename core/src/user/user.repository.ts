import { eq } from 'drizzle-orm';
import type { UserDomain } from '@dnf/domain/user';
import { Db } from '../db';

type Insert = typeof Db.tables.users.$inferInsert;

/** Consultas da tabela `users`. Sem regra: quem decide o que pode é o controller (`core/src/api/user`). */
export namespace UserRepository {
  const { users } = Db.tables;

  export async function byId(id: string): Promise<UserDomain.Row | null> {
    const [row] = await Db.use().select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  /** Só diz se a conta existe (a cada requisição logada: não lê o registro inteiro). */
  export async function exists(id: string): Promise<boolean> {
    const [row] = await Db.use().select({ id: users.id }).from(users).where(eq(users.id, id)).limit(1);
    return !!row;
  }

  export async function byEmail(email: string): Promise<UserDomain.Row | null> {
    const [row] = await Db.use().select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  }

  export async function byGoogleId(googleId: string): Promise<UserDomain.Row | null> {
    const [row] = await Db.use().select().from(users).where(eq(users.googleId, googleId)).limit(1);
    return row ?? null;
  }

  export async function create(values: Insert): Promise<UserDomain.Row> {
    const [row] = await Db.use().insert(users).values(values).returning();
    return row!;
  }

  export async function update(id: string, data: Partial<Insert>): Promise<UserDomain.Row> {
    const [row] = await Db.use().update(users).set(data).where(eq(users.id, id)).returning();
    return row!;
  }

  export async function remove(id: string): Promise<void> {
    await Db.use().delete(users).where(eq(users.id, id));
  }
}
