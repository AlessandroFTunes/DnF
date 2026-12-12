import { z } from 'zod';
import { Common, DiferenteKey } from '../common';
import { Examples } from '../examples';
import { abilityScoresSchema } from './abilities';
import type { characters } from './character.sql';
import { Sheet } from './sheet';

/** Personagem: schemas Zod e regras puras (mesclar a ficha, nível total), sem banco nem HTTP. */
export namespace CharacterDomain {
  // Seções guardadas como JSON. No update cada uma é mesclada com a atual (ver `merge`).
  const Sections = {
    proficiencies: Sheet.Proficiencies,
    combat: Sheet.Combat,
    equipment: Sheet.Equipment,
    spellcasting: Sheet.Spellcasting,
    personality: Sheet.Personality,
    details: Sheet.Details,
  };
  type SectionName = keyof typeof Sections;
  const SECTION_NAMES = Object.keys(Sections) as SectionName[];

  const optionalKey = (description: string) => z.string().max(128).nullable().meta({ description });

  const Fields = z.object({
    name: z.string().trim().min(1).max(64).meta({ description: 'Character name.' }),
    edition: z.enum(DiferenteKey.EDITIONS).meta({
      description: 'Rules edition: 2014 (5e, SRD 5.1) or 2024 (5.5e, SRD 5.2).',
    }),
    classes: z.array(Sheet.ClassLevel).min(1).meta({
      description: 'Class levels (multiclass); the character level is their sum.',
    }),
    speciesKey: optionalKey('5e-FastAPI species id (as text), or null.'),
    backgroundKey: optionalKey('5e-FastAPI background id (as text), or null.'),
    alignmentKey: optionalKey('Alignment key (e.g. lawful-good), or null.'),
    featKeys: z.array(z.string().min(1).max(128)).meta({ description: 'Feats chosen by the player.' }),
    abilities: abilityScoresSchema.meta({ description: 'Ability scores.' }),
    xp: z.number().int().min(0).meta({ description: 'Experience points.' }),
    inspiration: z.boolean().meta({ description: 'Has (Heroic) Inspiration.' }),
    /** Usos gastos de habilidades limitadas (ex.: Fúria), pela chave da característica. */
    featureUses: z.record(z.string().min(1).max(128), z.number().int().min(0)).meta({
      description: 'Spent uses of limited features, by feature key.',
    }),
    ...Sections,
  });

  export const Info = Fields.extend({
    id: z.string().meta({ description: Common.IdDescription, example: Examples.Character.id }),
    ownerID: z.string().meta({ description: 'Id of the user who owns the character.' }),
    level: z.number().int().meta({ description: 'Total level (sum of class levels).' }),
    timeCreated: z.iso.datetime().meta({ description: 'When it was created.' }),
    timeUpdated: z.iso.datetime().meta({ description: 'When it was last updated.' }),
  }).meta({
    ref: 'Character',
    description: "A player character: the player's choices and state. Rules data comes from the 5e-FastAPI.",
    example: Examples.Character,
  });
  export type Info = z.infer<typeof Info>;

  // Criar exige só identidade, classe e atributos; o resto começa vazio.
  export const Create = Fields.extend({
    speciesKey: Fields.shape.speciesKey.default(null),
    backgroundKey: Fields.shape.backgroundKey.default(null),
    alignmentKey: Fields.shape.alignmentKey.default(null),
    featKeys: Fields.shape.featKeys.default([]),
    xp: Fields.shape.xp.default(0),
    inspiration: Fields.shape.inspiration.default(false),
    featureUses: Fields.shape.featureUses.default({}),
    proficiencies: Sheet.Proficiencies.prefault({}),
    combat: Sheet.Combat.prefault({}),
    equipment: Sheet.Equipment.prefault({}),
    spellcasting: Sheet.Spellcasting.prefault({}),
    personality: Sheet.Personality.prefault({}),
    details: Sheet.Details.prefault({}),
  });

  // Seções aceitam só os campos que mudaram; o resto vem do registro atual.
  export const Patch = Fields.partial().extend({
    id: Info.shape.id,
    proficiencies: patchOf(Sheet.Proficiencies),
    combat: patchOf(Sheet.Combat),
    equipment: patchOf(Sheet.Equipment),
    spellcasting: patchOf(Sheet.Spellcasting),
    personality: patchOf(Sheet.Personality),
    details: patchOf(Sheet.Details),
  });

  /** O que o servidor recebe no update: o `Patch` sem o id (que vai na rota). */
  export const PatchBody = Patch.omit({ id: true });

  /** Colunas que a lista aceita para ordenar (`chave` crescente, `-chave` decrescente). */
  export const Sort = z.enum(['name', '-name', 'level', '-level', 'timeCreated', '-timeCreated', 'timeUpdated', '-timeUpdated']);

  export const ListQuery = Common.Query({ sort: Sort.optional(), search: z.string().optional() });

  /**
   * Aplica um `patch` ao personagem `current`: devolve só o que muda. Cada seção (combat, equipment…) é mesclada com
   * a atual; mudar as classes recalcula o nível total (soma dos níveis de classe, guardado para ordenar a lista).
   */
  export function merge(current: Info, patch: z.output<typeof PatchBody>) {
    const data: Record<string, unknown> = { ...patch };
    for (const name of SECTION_NAMES) {
      if (patch[name]) data[name] = Sections[name].parse({ ...current[name], ...stripUndefined(patch[name]) });
    }
    if (patch.classes) data.level = levelOf(patch.classes);
    return data;
  }

  export function levelOf(classes: { level: number }[]): number {
    return classes.reduce((sum, c) => sum + c.level, 0);
  }

  export type Row = typeof characters.$inferSelect;

  /** Do banco para o formato do app; registros antigos podem não ter uma seção, e o `parse` completa com os padrões. */
  export function fromRow(row: Row): Info {
    return {
      id: row.id,
      ownerID: row.ownerId,
      name: row.name,
      edition: row.edition,
      level: row.level,
      classes: row.classes ?? [],
      speciesKey: row.speciesKey || null,
      backgroundKey: row.backgroundKey || null,
      alignmentKey: row.alignmentKey || null,
      featKeys: row.featKeys ?? [],
      abilities: row.abilities,
      xp: row.xp,
      inspiration: row.inspiration,
      featureUses: row.featureUses ?? {},
      proficiencies: Sheet.Proficiencies.parse(row.proficiencies ?? {}),
      combat: Sheet.Combat.parse(row.combat ?? {}),
      equipment: Sheet.Equipment.parse(row.equipment ?? {}),
      spellcasting: Sheet.Spellcasting.parse(row.spellcasting ?? {}),
      personality: Sheet.Personality.parse(row.personality ?? {}),
      details: Sheet.Details.parse(row.details ?? {}),
      timeCreated: row.created.toISOString(),
      timeUpdated: row.updated.toISOString(),
    };
  }
}

/**
 * Seção parcial para o update. O `.partial()` do Zod 4 ainda aplica os defaults internos
 * (`{ hpCurrent: 5 }` zeraria a CA); aqui campo ausente fica ausente e é mesclado com o atual.
 */
function patchOf<S extends z.ZodObject>(schema: S) {
  const shape = Object.fromEntries(
    Object.entries(schema.shape).map(([key, field]) => [
      key,
      (field instanceof z.ZodDefault ? field.unwrap() : field).optional(),
    ]),
  );
  return z.object(shape).optional() as unknown as z.ZodOptional<z.ZodObject<{
    [K in keyof S['shape']]: z.ZodOptional<S['shape'][K]>;
  }>>;
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}
