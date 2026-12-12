import { z } from 'zod';
import { CharacterDomain } from '../character/character.domain';
import { Common, DiferenteKey } from '../common';
import { Examples } from '../examples';
import { UserDomain } from '../user/user.domain';
import type { mesaMembers, mesas } from './mesa.sql';

/**
 * Mesa de jogo: schemas Zod e regras puras, sem banco nem HTTP. Quem pode o quê o servidor decide
 * (`core/src/api/mesa`): o mestre lê os personagens da mesa dele; para entrar, o jogador precisa do código e de um
 * personagem seu da mesma edição.
 */
export namespace MesaDomain {
  export const Info = z
    .object({
      id: z.string().meta({ description: Common.IdDescription, example: Examples.Mesa.id }),
      gmID: z.string().meta({ description: 'Id of the game master (owner).' }),
      name: z.string().trim().min(1).max(64).meta({ description: 'Table name.' }),
      description: z.string().trim().max(2000).meta({ description: 'Free text for the players.' }),
      edition: z.enum(DiferenteKey.EDITIONS).meta({
        description: 'Rules edition; characters must use the same one.',
      }),
      inviteCode: z.string().meta({ description: 'Code players use to join.' }),
      cover: z.string().nullable().meta({
        description: 'Path of the cover image in the NAS storage (e.g. "<mesaID>/imagens/capa.png"), or null for none.',
      }),
      timeCreated: z.iso.datetime().meta({ description: 'When it was created.' }),
      timeUpdated: z.iso.datetime().meta({ description: 'When it was last updated.' }),
    })
    .meta({ ref: 'Mesa', description: 'A game table run by a game master.', example: Examples.Mesa });
  export type Info = z.infer<typeof Info>;

  export const Member = z
    .object({
      id: z.string().meta({ description: Common.IdDescription, example: Examples.MesaMember.id }),
      mesaID: z.string().meta({ description: 'Id of the table.' }),
      userID: z.string().meta({ description: 'Id of the player.' }),
      playerName: z.string().meta({ description: 'How the player appears to others: nickname, or name.' }),
      character: CharacterDomain.Info.meta({ description: 'Character the player brought to the table.' }),
      timeJoined: z.iso.datetime().meta({ description: 'When the player joined.' }),
    })
    .meta({
      ref: 'MesaMember',
      description: 'A player at a table, with their character.',
      example: Examples.MesaMember,
    });
  export type Member = z.infer<typeof Member>;

  /** Aceita o código como o jogador digitar: minúsculas, espaços e traços (ex.: "k7q2-xmh4"). */
  export const InviteCode = z
    .string()
    .transform((code) => code.replace(/[^a-z0-9]/gi, '').toUpperCase())
    .pipe(z.string().length(8));

  export const Sort = z.enum(['name', '-name', 'timeCreated', '-timeCreated', 'timeUpdated', '-timeUpdated']);

  export const ListQuery = Common.Query({ sort: Sort.optional(), search: z.string().optional() });

  export const Create = Info.pick({ name: true, edition: true }).extend({ description: Info.shape.description.default('') });

  // A edição não muda: os personagens que já entraram são daquela edição.
  export const Patch = Info.pick({ name: true, description: true, cover: true }).partial();

  export const JoinInput = z.object({ inviteCode: InviteCode, characterID: CharacterDomain.Info.shape.id });

  // Sem 0/O e 1/I, que confundem ao digitar.
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  /** Código de convite novo, sorteado (8 caracteres do alfabeto sem letras ambíguas). */
  export function newInviteCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  }

  export type Row = typeof mesas.$inferSelect;
  export type MemberRow = typeof mesaMembers.$inferSelect;

  export function fromRow(row: Row): Info {
    return {
      id: row.id,
      gmID: row.gmId,
      name: row.name,
      description: row.description,
      edition: row.edition,
      inviteCode: row.inviteCode,
      cover: row.cover || null,
      timeCreated: row.created.toISOString(),
      timeUpdated: row.updated.toISOString(),
    };
  }

  export function memberFromRows(member: MemberRow, character: CharacterDomain.Row, player: UserDomain.Row): Member {
    return {
      id: member.id,
      mesaID: member.mesaId,
      userID: member.userId,
      playerName: UserDomain.displayName(player),
      character: CharacterDomain.fromRow(character),
      timeJoined: member.created.toISOString(),
    };
  }
}
