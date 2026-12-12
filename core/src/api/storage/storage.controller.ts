import { MesaRepository } from '../../mesa/mesa.repository';
import { Nas } from '../../storage';
import type { Ctx } from '../context';

/** Se o usuário pode ler o arquivo, pela regra do `Nas.reader`: o mestre lê tudo; o jogador, só o que a regra deixa. */
async function canRead(rule: { mesaID: string; reader: string }, userID: string): Promise<boolean> {
  const mesa = await MesaRepository.byId(rule.mesaID);
  if (!mesa) return false;
  if (mesa.gmId === userID) return true;
  return rule.reader === 'member' && (await MesaRepository.isMember(rule.mesaID, userID));
}

/**
 * Entrega arquivos do NAS (`GET /nas/<mesa>/imagens|mapas/<arquivo>`): o mestre lê tudo da mesa dele; o jogador só a
 * pasta "imagens" das mesas em que participa. Sem direito, 404 igual a "não existe", para não revelar quais arquivos há.
 */
export namespace StorageController {
  export async function serve(c: Ctx) {
    const notFound = () => c.json({ message: 'Arquivo não encontrado.' }, 404);
    const url = c.req.path.replace(/^\/nas\//, '');
    const rule = Nas.reader(url);
    if (!rule || !(await canRead(rule, c.get('user').id))) return notFound();

    const file = await Nas.read(url);
    if (!file) return notFound();
    return c.body(new Blob([file.data as BlobPart]), 200, {
      'Content-Type': file.type,
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    });
  }
}
