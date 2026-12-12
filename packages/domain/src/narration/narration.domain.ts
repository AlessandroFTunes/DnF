/** Narração (texto → fala): o formato da fala gerada, igual para todos os provedores. */
export namespace NarrationDomain {
  /** Fala gerada: áudio em base64, início de cada letra do texto (s) e duração (s). */
  export interface Result {
    audio: string;
    /** Formato do áudio; sem o campo, mp3 (respostas e cache de antes do Piper). */
    format?: 'mp3' | 'wav';
    starts: number[];
    duration: number;
  }
}
