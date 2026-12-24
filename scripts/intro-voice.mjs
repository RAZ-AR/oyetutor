// Записи первых вопросов на всех языках: node scripts/intro-voice.mjs [языки] (нужны папка voice из npm run build и ffmpeg).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { speak } from '../api/_lib/voice.js';
import { LANGS } from '../public/lang.js';

const only = process.argv.slice(2);
for (const lang of only.length ? only : Object.keys(LANGS)) {
  const { default: { intro } } = await import(`../public/lang/${lang}.js`), out = new URL(`../public/intro/${lang}/`, import.meta.url).pathname;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const [id, x] of Object.entries(intro)) {
    const wav = `${out}${id}.wav`;
    writeFileSync(wav, speak(Array.isArray(x) ? x[1] : x, 'puff', lang));
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-b:a', '64k', wav.replace('.wav', '.mp3')]);
    rmSync(wav);
  }
  console.log(lang);
}
