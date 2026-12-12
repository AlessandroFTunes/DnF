import { createHash } from 'node:crypto';
import { NarrationRepository } from '../../narration/narration.repository';
import type { Ctx } from '../context';
import { CACHE_VERSION, MAX_TEXT, narratorProviders, providers } from './providers';

/**
 * Narração: `GET /tts?text=…` (narrador) e `GET /tts/sage?text=…` (Grande Sábio). Devolvem
 * `{ audio (base64), format, starts, duration }` (`Narration.Result`). Cada provedor é um adapter com `available()`
 * e um comando só, `createVoice(text)`, com a voz padrão fixa aqui (do ambiente vem só a chave/endereço).
 * Narrador: provedores de `TTS_PROVIDERS` (padrão `elevenlabs`), em ordem. Sábio: `elevenlabs-sage`, `piper` e
 * os do narrador. Se um cai, tenta o próximo. A fala do provedor principal fica na tabela `tts_cache`.
 */
export namespace NarrationController {
  async function speak(c: Ctx, voice: string, names: string[], text: string) {
    const key = createHash('sha256').update(`${CACHE_VERSION}|${voice}|${text}`).digest('hex');
    const saved = await NarrationRepository.cached(key);
    if (saved) return { status: 200, body: saved };

    const all = providers(c.get('env'));
    const errors: string[] = [];
    for (const name of names) {
      const provider = all[name];
      if (!provider?.available()) continue;
      try {
        const result = await provider.createVoice(text);
        // Só a fala do provedor principal é guardada: a de uma reserva não fica no lugar dela.
        if (name === names[0]) await NarrationRepository.save(key, result);
        return { status: 200, body: result };
      } catch (error) {
        errors.push(`${name}: ${error}`);
        console.warn('tts: provedor falhou', name, String(error));
      }
    }
    if (!errors.length) return { status: 503, body: { message: 'Narração desligada: nenhum provedor configurado.' } };
    return { status: 502, body: { message: 'Todos os provedores de voz falharam.', errors } };
  }

  /** Handler de uma voz: `first` são os provedores dela, antes dos do narrador. */
  function voice(name: string, first: string[]) {
    return async (c: Ctx) => {
      const text = (c.req.query('text') ?? '').trim();
      // Limite para ninguém gastar os créditos com textos longos.
      if (!text || text.length > MAX_TEXT) return c.json({ message: `Texto vazio ou maior que ${MAX_TEXT} caracteres.` }, 400);
      const names = [...first, ...narratorProviders(c.get('env')).filter((provider) => !first.includes(provider))];
      const { status, body } = await speak(c, name, names, text);
      return c.json(body, status as 200);
    };
  }

  export const narrator = voice('narrator', []);
  export const sage = voice('sage', ['elevenlabs-sage', 'piper']);
}
