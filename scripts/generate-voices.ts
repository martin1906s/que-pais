/**
 * Batch-generates Ecuadorian street NPC, Chapa, Driver, and Radio Noticias
 * voice clips using Gemini TTS (@google/genai) into public/audio/voices/*.wav.
 *
 * Usage:
 *   GEMINI_API_KEY=... bun run scripts/generate-voices.ts
 *   GEMINI_API_KEY=... bun run scripts/generate-voices.ts --force
 */
import 'dotenv/config';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { VOICE_CATALOG } from '../src/game/voiceCatalog';

const OUT_DIR = join(process.cwd(), 'public', 'audio', 'voices');
const SAMPLE_RATE = 24000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;

function wrapPcmAsWav(pcm: Uint8Array): Buffer {
  const header = Buffer.alloc(44);
  const dataSize = pcm.byteLength;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = PCM
  header.writeUInt16LE(CHANNELS, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8), 28);
  header.writeUInt16LE(CHANNELS * (BITS_PER_SAMPLE / 8), 32);
  header.writeUInt16LE(BITS_PER_SAMPLE, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, Buffer.from(pcm)]);
}

async function exists(path: string): Promise<boolean> {
  try {
    const s = await stat(path);
    return s.size > 44;
  } catch {
    return false;
  }
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    console.error('Set GEMINI_API_KEY in your environment or .env before running generate-voices.');
    process.exit(1);
  }

  const force = process.argv.includes('--force');
  await mkdir(OUT_DIR, { recursive: true });
  const ai = new GoogleGenAI({ apiKey });

  let generated = 0;
  let skipped = 0;

  for (const spec of VOICE_CATALOG) {
    const outPath = join(OUT_DIR, `${spec.id}.wav`);
    if (!force && (await exists(outPath))) {
      skipped++;
      continue;
    }

    process.stdout.write(`Generating ${spec.id} (${spec.voice})... `);
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-preview-tts',
      contents: [
        {
          role: 'user',
          parts: [{ text: `${spec.stylePrompt}: ${spec.text}` }],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: spec.voice },
          },
        },
      },
    });

    const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    const b64 = part?.inlineData?.data;
    if (!b64) {
      console.log('FAILED (no audio returned)');
      continue;
    }

    const raw = Buffer.from(b64, 'base64');
    const mime = part?.inlineData?.mimeType ?? '';
    const wav = mime.includes('wav') ? raw : wrapPcmAsWav(raw);
    await writeFile(outPath, wav);
    generated++;
    console.log(`OK (${Math.round(wav.byteLength / 1024)} KB)`);
  }

  console.log(`Done. Generated: ${generated}, skipped: ${skipped}, total: ${VOICE_CATALOG.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
