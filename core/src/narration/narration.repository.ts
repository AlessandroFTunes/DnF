import { eq } from 'drizzle-orm';
import type { NarrationDomain } from '@dnf/domain/narration';
import { Db } from '../db';

/** Falas já geradas (tabela `tts_cache`): cada fala é paga ao provedor uma vez só. */
export namespace NarrationRepository {
  const { ttsCache } = Db.tables;

  export async function cached(key: string): Promise<NarrationDomain.Result | null> {
    const [row] = await Db.use().select({ result: ttsCache.result }).from(ttsCache).where(eq(ttsCache.key, key)).limit(1);
    return row?.result ?? null;
  }

  export async function save(key: string, result: NarrationDomain.Result): Promise<void> {
    await Db.use().insert(ttsCache).values({ key, result }).onConflictDoNothing();
  }
}
