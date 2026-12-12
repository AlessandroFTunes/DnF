import { jsonb, pgTable, text } from 'drizzle-orm/pg-core';
import { created } from '../db/columns';
import type { NarrationDomain } from './narration.domain';

/** Falas já geradas pelos provedores de voz (uma por voz e texto): cada fala é paga uma vez só. */
export const ttsCache = pgTable('tts_cache', {
  key: text().primaryKey(),
  result: jsonb().$type<NarrationDomain.Result>().notNull(),
  created: created(),
});
