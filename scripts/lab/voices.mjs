// Записи фраз для лаборатории: node scripts/lab/voices.mjs (нужны папка voice из npm run build и ffmpeg).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { speak } from '../../api/_lib/voice.js';
import { PHRASES as MONSTERS } from '../../public/pet/acting.js';
import { PHRASES as FRIENDS } from './phrases.js';

const OUT = new URL('./voice/', import.meta.url).pathname, PET = { D: 'gromych', E: 'zhuzha', F: 'pik' };
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [hero, list] of Object.entries({ ...MONSTERS, ...FRIENDS })) for (const { id, text } of list) {
  const wav = `${OUT}${hero}-${id}.wav`;
  writeFileSync(wav, speak(text, PET[hero] ?? hero, 'ru'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-af', 'loudnorm=I=-17:TP=-2', '-ar', '32000', '-b:a', '64k', wav.replace('.wav', '.mp3')]);
  rmSync(wav);
  console.log(hero, id, text);
}
