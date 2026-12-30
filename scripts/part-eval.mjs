import { answer } from '../api/_lib/pet.js';
import { keepAsking, newNotes } from '../api/_lib/lesson.js';
import { gapOf, LESSONS } from '../public/lessons.js';
const VAGUE = { ru: 'Ну, я не знаю', en: 'Um, I do not know', fr: 'Euh, je ne sais pas', es: 'Pues, no lo sé', de: 'Ähm, ich weiß nicht' };
async function run(id, lang) {
  const L = LESSONS[id], { title, questions, answers } = L[lang], notes = {}, out = [];
  let history = [], asked = -1;
  for (let turn = 0; turn < 8; turn++) {
    const q = gapOf({ notes }, L); if (q < 0) break;
    const part = L.where[q], reached = L.where.map((p) => p <= part);
    if (part !== asked) history = [{ role: 'user', content: title }, { role: 'assistant', content: questions[q] }];
    asked = part;
    const text = turn ? answers[q] : VAGUE[lang], lesson = { id, title, questions, notes: { ...notes }, reached };
    try {
      const r = await answer({ user: { pet_name: 'Puff', age: '7-9' }, facts: [], history, text, lang, lesson });
      const added = newNotes(lesson, r.notes), say = keepAsking(lesson, added, r.text, lang);
      for (const n of added) notes[n.question] = { text: n.text };
      const next = gapOf({ notes }, L), done = next < 0 || L.where[next] > part;
      out.push(`PE ${id}/${lang} part${part} [${text}] => ${say} | notes ${JSON.stringify(added.map((n) => [n.question, n.text]))}${done ? ' DONE' : ''}${done && say.includes('?') ? ' !ASKS' : ''}${turn && !added.length ? ' !NONOTE' : ''}${added.some((n) => !reached[n.question - 1]) ? ' !AHEAD' : ''}`);
      history.push({ role: 'user', content: text }, { role: 'assistant', content: say });
    } catch (e) { out.push(`PE ${id}/${lang} ERROR ${e.message}`); break; }
  }
  console.log(out.join('\n'));
}
const all = Object.keys(LESSONS).flatMap((id) => Object.keys(VAGUE).map((l) => [id, l]));
for (let i = 0; i < all.length; i += 3) await Promise.all(all.slice(i, i + 3).map((a) => run(...a)));
