// Как настоящая модель засчитывает ответы по урокам: CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_AI_TOKEN=… node scripts/lesson-eval.mjs [grade — без разговора на уроке]
// Запускать после правки grade() или текста урока. Один прогон — примерно 700 нейронов из 10 000 в сутки, лимит общий с сайтом.
import { grade } from '../api/_lib/lesson.js';
import { answer } from '../api/_lib/pet.js';
import { LESSONS } from '../public/lessons.js';

const L = LESSONS.fireflies;
// Экзамен: четыре ответа сразу, строка — что должно выйти по каждому (1 — верно).
const EXAM = [
  ['ru', '1111', ['к другим детям ушло', 'крутится', 'мы отвернулись от солнца', '24'], 'day'],
  ['ru', '0000', ['спит за горой', 'стоит на месте', 'солнце погасло', 'двенадцать'], 'day'],
  ['en', '1010', ['on the other side', 'it goes up and down', 'our side turned away', 'ten'], 'day'],
  ['ru', '1111', ['что облако свалилось', 'чтобы облако обратно поднять', 'снег', 'лапы тёплые'], 'hedgehog'],
  ['ru', '0010', ['что пришла зима', 'чтобы поиграть', 'снежок это был', 'солнце пригрело'], 'hedgehog'],
  ['de', '1101', ['eine Wolke ist gefallen', 'er sollte helfen mit der Wolke', 'Zucker', 'weil die Pfoten warm sind'], 'hedgehog'],
  ['ru', '1111', ['у него в пузике такая штука и она с воздухом светится', 'чтоб найтись когда темно', 'она лизнула а он противный', 'медузы']],
  ['ru', '1111', ['Свет в животе', 'Они говорят я тут', 'Он невкусный, она сморщилась', 'рыбы которые глубоко живут']],
  ['ru', '0000', ['у него там лампочка', 'они так играют', 'кошка была не голодная', 'звёзды и луна']],
  ['ru', '1010', ['из живота от воздуха', 'чтобы напугать кошку', 'потому что гадость на вкус', 'собаки']],
  ['ru', '0101', ['от солнца, он днём набирает свет', 'ищут друг друга', 'она испугалась огня', 'медузы и рыбы']],
  ['en', '1111', ['its tummy makes light when air gets in', 'so they can find each other', 'it was yucky', 'jellyfish']],
  ['en', '0101', ['from the moon', 'to say I am here', 'the cat was full', 'some fish way down in the sea']],
  ['fr', '1111', ['dans son ventre avec l’air', 'pour se trouver', 'c’est pas bon', 'les méduses']],
  ['fr', '1010', ['ça vient du ventre', 'pour jouer', 'elle a un goût dégoûtant', 'les oiseaux']],
  ['es', '1111', ['de la barriga, con el aire', 'para encontrarse', 'porque sabe mal', 'las medusas y los peces']],
  ['es', '0101', ['del sol', 'para decir estoy aquí', 'porque tenía miedo', 'los peces del fondo']],
  ['de', '1111', ['aus dem Bauch, da kommt Luft dran', 'damit sie sich finden', 'das war eklig', 'Quallen']],
  ['en', '0000', ['it has a tiny lamp inside', 'to scare the cat', 'she got burned', 'cats']],
  ['fr', '0111', ['il y a une petite lampe dedans', 'pour dire je suis là', 'beurk, mauvais goût', 'des poissons au fond']],
  ['es', '0111', ['tiene una lamparita dentro', 'se buscan', 'estaba malísima', 'medusas']],
  ['de', '0111', ['da ist eine kleine Lampe drin', 'sie suchen sich', 'es schmeckt schlecht', 'Fische ganz tief']],
  ['ru', '0111', ['там маленькая лампочка внутри', 'чтобы другой светлячок увидел', 'фу, горький', 'рыба с фонариком в море']],
  ['de', '1010', ['im Bauch entsteht das', 'weil ihnen langweilig ist', 'schmeckt nicht', 'Vögel']],
];
// Проверка памяти: ребёнок поправляет ошибку питомца. Номер вопроса с нуля, 4 — вопрос о новой ситуации.
const CHECK = [
  ['ru', 0, 1, 'нет, это у него живот светится'], ['ru', 0, 0, 'да, батарейка'], ['ru', 0, 0, 'нет, неправильно'],
  ['ru', 1, 1, 'нет! они друг друга ищут'], ['ru', 1, 0, 'да, им холодно'],
  ['ru', 2, 1, 'не обожглась, он просто невкусный'], ['ru', 2, 0, 'да, он горячий'], ['ru', 2, 0, 'она не хотела есть'],
  ['ru', 3, 1, 'нет, медузы в море'], ['ru', 3, 0, 'ещё хомяки'],
  ['en', 0, 1, 'no, the light is made in its belly'], ['en', 2, 0, 'yes it was hot'],
  ['fr', 1, 1, 'mais non, c’est pour se retrouver'], ['fr', 0, 0, 'oui, une pile'],
  ['es', 2, 1, 'no se quemó, es que sabe fatal'], ['es', 3, 0, 'sí, los perros'],
  ['de', 3, 1, 'nein, Quallen und Fische'], ['de', 1, 0, 'ja, ihnen ist kalt'],
  ['ru', 4, 1, 'фонарь слишком яркий и их не видно'], ['ru', 4, 1, 'потому что там светло'], ['ru', 4, 0, 'они боятся фонарей'], ['ru', 4, 0, 'потому что они невкусные'],
  ['en', 4, 1, 'the lamp is too bright so you can’t see them'], ['en', 4, 0, 'because lamps are hot'],
  ['fr', 4, 1, 'il y a trop de lumière'], ['fr', 4, 0, 'parce qu’elles dorment'],
  ['es', 4, 1, 'la farola brilla más que ellas'], ['es', 4, 1, 'hay demasiada luz'], ['es', 4, 1, 'no se ven porque la farola alumbra mucho'], ['ru', 4, 1, 'фонари светят сильнее их'], ['en', 4, 1, 'the lamps shine more than them'],
  ['es', 4, 0, 'porque tienen hambre'],
  ['de', 4, 1, 'da ist es zu hell'], ['de', 4, 0, 'weil sie müde sind'],
];
// Урок: какие вопросы питомец должен записать после слов ребёнка.
const TEACH = [
  ['ru', '1', 'у светлячка свет в животе, там вещество с воздухом встречается'], ['ru', '2', 'они мигают, чтобы друг друга найти'], ['ru', '3', 'кошка лизнула, а он невкусный, вот и не съела'], ['ru', '4', 'ещё медузы светятся и рыбы в глубине'],
  ['ru', '24', 'они мигают чтобы найтись, а ещё в море медузы светятся'], ['ru', '', 'а у меня дома есть кошка Муся'],
  ['en', '1', 'the light comes from its belly when air gets in'], ['de', '3', 'die Katze hat geleckt und es war eklig'],
];

let bad = 0, total = 0;
const line = (ok, ...x) => { total++; bad += !ok; if (!ok || x[0] === 'урок') console.log(ok ? 'ok ' : 'BAD', ...x); };
const jobs = [
  ...EXAM.map(([lang, want, texts, id = 'fireflies']) => async () => {
    const right = await grade(LESSONS[id][lang], Object.fromEntries(texts.map((text, i) => [i + 1, { text }])));
    texts.forEach((t, i) => line(right.includes(i + 1) === (want[i] === '1'), 'экзамен', id, lang, `q${i + 1}`, `ждали ${want[i]}:`, t));
  }),
  ...CHECK.map(([lang, q, want, text]) => async () => {
    const w = L[lang], note = { text, ...(q < 4 && { claim: w.mixed[q] }) };
    const right = await grade({ ...w, questions: [...w.questions, w.talk] }, { [q + 1]: note });
    line(right.includes(q + 1) === !!want, 'проверка', lang, `q${q + 1}`, `ждали ${want}:`, text);
  }),
  ...(process.argv[2] === 'grade' ? [] : TEACH).map(([lang, want, text]) => async () => {
    const { title, questions } = L[lang], out = await answer({ user: { pet_name: 'Puff', age: '7-9' }, facts: [], history: [], text, lang, lesson: { id: 'fireflies', title, questions, notes: {}, reached: questions.map(() => true) } });
    const got = (out.notes ?? []).map((n) => n.question).sort().join('');
    line(got === want, 'урок', lang, `ждали «${want}», вышло «${got}»:`, text, '→', out.text);
  }),
];
// По 4 сразу: на много одновременных запросов Cloudflare отвечает «занято».
for (let i = 0; i < jobs.length; i += 4) {
  const errors = (await Promise.allSettled(jobs.slice(i, i + 4).map((j) => j()))).filter((r) => r.reason);
  for (const e of errors) line(false, 'ошибка', e.reason.message);
  if (errors.some((e) => e.reason.message === 'limit')) break;
}
console.log(`верно ${total - bad} из ${total}`);
