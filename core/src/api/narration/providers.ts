import type { NarrationDomain } from '@dnf/domain/narration';
import type { Env } from '../context';

/**
 * Provedores de voz (adapters): cada um tem `available()` e um comando só, `createVoice(text)`, com a voz padrão fixa
 * aqui (do ambiente vem só a chave/endereço).
 */
export interface Provider {
  available(): boolean;
  createVoice(text: string): Promise<NarrationDomain.Result>;
}

/** Aumente para descartar as falas guardadas (trocou a voz ou os ajustes de um adapter). */
export const CACHE_VERSION = 1;
export const MAX_TEXT = 600;

const VOICE_ID = 'pFZP5JQG7iQjIQuC4Bku'; // Lily
const MODEL_ID = 'eleven_multilingual_v2';
const AUDIO_EFFECTS = { environment_id: 'hall', distance: 0.1, send_level: 0.45 };

type VoiceSettings = { stability: number; similarity_boost: number; style: number; use_speaker_boost: boolean; speed: number };

function elevenLabs(env: Env, settings: VoiceSettings): Provider {
  return {
    available: () => !!env.ELEVENLABS_API_KEY,
    async createVoice(text) {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/with-timestamps?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, model_id: MODEL_ID, voice_settings: settings, audio_effects: AUDIO_EFFECTS }),
          signal: AbortSignal.timeout(30_000),
        },
      );
      if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as {
        audio_base64: string;
        alignment?: { character_start_times_seconds: number[]; character_end_times_seconds: number[] };
      };
      const starts = json.alignment?.character_start_times_seconds ?? [];
      const ends = json.alignment?.character_end_times_seconds ?? [];
      return { audio: json.audio_base64, format: 'mp3', starts, duration: ends.at(-1) ?? 0 };
    },
  };
}

function piper(env: Env): Provider {
  return {
    available: () => !!env.PIPER_URL,
    async createVoice(text) {
      // O Piper do NAS gera mais ou menos em tempo real: uma fala longa leva alguns segundos.
      const res = await fetch(`${env.PIPER_URL!.replace(/\/+$/, '')}/tts?text=${encodeURIComponent(text)}`, {
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`Piper ${res.status}: ${await res.text()}`);
      return (await res.json()) as NarrationDomain.Result;
    },
  };
}

export function providers(env: Env): Record<string, Provider> {
  return {
    // Narrador: estabilidade alta e estilo zero, sem emoção, sempre igual.
    elevenlabs: elevenLabs(env, { stability: 0.9, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 0.92 }),
    // Grande Sábio: a mesma voz, mais solta, para a entonação seguir a pontuação do roteiro.
    'elevenlabs-sage': elevenLabs(env, { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: 0.95 }),
    piper: piper(env),
  };
}

export function narratorProviders(env: Env): string[] {
  return (env.TTS_PROVIDERS || 'elevenlabs')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}
