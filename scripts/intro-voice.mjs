// Записи первых вопросов: node scripts/intro-voice.mjs (нужны папка voice из npm run build и ffmpeg).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { speak } from '../api/_lib/voice.js';
import { INTRO } from '../public/intro.js';

const OUT = new URL('../public/intro/', import.meta.url).pathname;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const { voice, text } of INTRO.flatMap((q) => [q, ...q.answers.map((a) => ({ voice: a.voice, text: a.reply }))])) {
  const wav = `${OUT}${voice}.wav`;
  writeFileSync(wav, speak(text, 'puff'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-af', 'loudnorm=I=-17:TP=-2', '-ar', '32000', '-b:a', '64k', wav.replace('.wav', '.mp3')]);
  rmSync(wav);
}
