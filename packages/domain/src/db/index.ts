import { characters } from '../character/character.sql';
import { gridScenes, grids } from '../grid/grid.sql';
import { mesaMembers, mesas } from '../mesa/mesa.sql';
import { ttsCache } from '../narration/narration.sql';
import { users } from '../user/user.sql';

/**
 * Todas as tabelas Drizzle do DnF. Cada uma mora ao lado do domínio dela (`<módulo>/<módulo>.sql.ts`); só o servidor
 * importa este arquivo (o `Db` do core e o drizzle-kit). O app importa o `index.ts` de cada módulo, sem as tabelas.
 */
export const tables = { users, characters, mesas, mesaMembers, grids, gridScenes, ttsCache };
export type Tables = typeof tables;
