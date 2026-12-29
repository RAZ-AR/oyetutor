// Слышит ли питомец, на каком языке говорит ребёнок, и отвечает ли на нём. Фразы озвучивает наш голос, слушает настоящая модель: node scripts/hear-eval.mjs
// Нужны CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_AI_TOKEN и npm run build. Около 600 нейронов.
import { answer, hear } from '../api/_lib/pet.js';
import { speak } from '../api/_lib/voice.js';
import { grade } from '../api/_lib/lesson.js';
import { langOf } from '../public/lang.js';
import { LESSONS } from '../public/lessons.js';

const SAY = {
  ru: ['Земля вертится, поэтому бывает день и ночь.', 'Листья зелёные.', 'Да', 'Не знаю'],
  en: ['The Earth spins, that is why we have day and night.', 'Leaves are green.', 'Yes', 'I don’t know'],
  fr: ['La Terre tourne, c’est pour ça qu’il y a le jour et la nuit.', 'Les feuilles sont vertes.', 'Oui', 'Je ne sais pas'],
  es: ['La Tierra gira, por eso hay día y noche.', 'Las hojas son verdes.', 'Sí', 'No lo sé'],
  de: ['Die Erde dreht sich, darum gibt es Tag und Nacht.', 'Blätter sind grün.', 'Ja', 'Ich weiß es nicht'],
};
// Голос человеческой высоты: у питомца он искажён нарочно. now — на каком языке шёл разговор: и тот же, и чужой.
const cases = Object.entries(SAY).flatMap(([lang, list]) => list.flatMap((text) => { const wav = speak(text, 'intro', lang); return [lang, lang === 'ru' ? 'en' : 'ru'].map((now) => ({ lang, now, text, wav })); }));
let bad = 0;
for (let i = 0; i < cases.length; i += 8) {
  for (const line of await Promise.all(cases.slice(i, i + 8).map(async ({ lang, now, text, wav }) => {
    const r = await hear(wav, now).catch((e) => ({ lang: e.message }));
    // Одно слово может остаться на языке разговора, но не должно увести его на чужой.
    const ok = r.lang === lang || (!text.includes(' ') && r.lang === now);
    if (!ok) bad++;
    return `${ok ? 'ok  ' : 'МИМО'} ${now}→${lang}: «${text}» → ${r.lang} «${r.text}»`;
  }))) console.log(line);
}
console.log(`слух: верно ${cases.length - bad} из ${cases.length}`);

// Разговор и тетрадь были на другом языке, ребёнок перешёл на свой: и в разговоре, и на уроке.
const OLD = { ru: ['Расскажу про листья', 'Ого! А что листья делают?', 'Кит дышит воздухом'], en: ['I will tell you about leaves', 'Wow! And what do leaves do?', 'Whales breathe air'] };
const talks = Object.keys(SAY).flatMap((lang) => [false, true].map((lesson) => ({ lang, lesson })));
let off = 0; // на уроке модель повторяет и старую запись на прежнем языке, её отсеивает newNotes: там смотрим только на ответ
for (let i = 0; i < talks.length; i += 8) {
  for (const line of await Promise.all(talks.slice(i, i + 8).map(async ({ lang, lesson }) => {
    const [u, a, fact] = OLD[lang === 'ru' ? 'en' : 'ru'], { title, questions } = LESSONS.day[lang];
    const out = await answer({ user: { pet_name: 'Pik', age: '7-9' }, facts: [{ id: 1, text: fact }], history: [{ role: 'user', content: u }, { role: 'assistant', content: a }], text: SAY[lang][0], lang, lesson: !lesson ? null : { title, questions, notes: { 1: { text: fact } } } });
    const ok = langOf(out.text, '') === lang && (lesson || !out.learned || langOf(out.learned, '') === lang);
    if (!ok) off++;
    return `${ok ? 'ok  ' : 'МИМО'} ${lang}${lesson ? ', урок' : ''}: ${out.text} | ${out.learned}`;
  }))) console.log(line);
}
console.log(`ответ: на языке ребёнка ${talks.length - off} из ${talks.length}`);

// Экзамен: приложение на русском, а объяснял ребёнок на другом языке. Первые три ответа верные, четвёртый — ошибка питомца.
for (const lang of ['en', 'fr', 'es', 'de']) {
  const { answers, mixed } = LESSONS.day[lang];
  console.log('экзамен', lang, JSON.stringify(await grade(LESSONS.day.ru, { 1: { text: answers[0] }, 2: { text: answers[1] }, 3: { text: answers[2] }, 4: { text: mixed[3] } })), 'ждём [1,2,3]');
}
