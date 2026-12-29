// Записи первых вопросов, историй и вопросов экзамена: [ONLY=intro|lesson] node scripts/intro-voice.mjs [языки] (нужны папка voice из npm run build и ffmpeg).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { speak } from '../api/_lib/voice.js';
import { LANGS } from '../public/lang.js';
import { LESSONS } from '../public/lessons.js';

const only = process.argv.slice(2), { ONLY } = process.env;
for (const lang of only.length ? only : Object.keys(LANGS)) {
  const { default: { intro } } = await import(`../public/lang/${lang}.js`);
  if (ONLY !== 'lesson') save(lang, `intro/${lang}/`, 'intro', Object.entries(intro).map(([id, x]) => [id, Array.isArray(x) ? x[1] : x]));
  if (ONLY !== 'intro') for (const [id, { [lang]: { title, story, questions } }] of Object.entries(LESSONS)) {
    save(lang, `lesson/${id}/${lang}/`, 'narrator', [['story', [`${title}.`, ...story].join('\n')], ...questions.map((q, i) => [`q${i + 1}`, q])]);
  }
  console.log(lang);
}

function save(lang, dir, voice, texts) {
  const out = new URL(`../public/${dir}`, import.meta.url).pathname;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const [id, text] of texts) {
    const wav = `${out}${id}.wav`;
    writeFileSync(wav, speak(text, voice, lang));
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-b:a', '64k', wav.replace('.wav', '.mp3')]);
    rmSync(wav);
  }
}
