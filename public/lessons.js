// Уроки: текст один для телефона и сервера. Записи истории и вопросов — lesson/<урок>/<код>/, их собирает scripts/intro-voice.mjs.
// where: в каком абзаце истории ответ на каждый вопрос. Вопросы видит нейросеть-питомец, поэтому ответов в них быть не должно.
export const LESSONS = {
  hedgehog: {
    where: [0, 1, 3, 2],
    ru: {
      title: 'Ёжик и упавшее облако',
      story: [
        'Утром Ёжик выглянул из норки. Всё вокруг было белое и пушистое. «Облако упало!» — испугался Ёжик.',
        'Он позвал Зайца, чтобы вместе вернуть облако на небо. Они набрали полные лапы белого пуха.',
        'Но пух стал таять и превратился в воду, потому что лапы были тёплые.',
        '«Это не облако, — засмеялся Заяц. — Это снег! Он упал с неба, пока ты спал».',
      ],
      questions: ['Что подумал Ёжик, когда выглянул из норки?', 'Зачем Ёжик позвал Зайца?', 'Что это было на самом деле?', 'Почему белый пух стал водой?'],
      dunno: 'Ой… А этого я пока не знаю.',
    },
    en: {
      title: 'The Hedgehog and the Fallen Cloud',
      story: [
        'One morning Hedgehog peeked out of his burrow. Everything around was white and fluffy. “A cloud has fallen down!” gasped Hedgehog.',
        'He called Hare so that together they could put the cloud back in the sky. They scooped up big pawfuls of white fluff.',
        'But the fluff began to melt and turned into water, because their paws were warm.',
        '“This is not a cloud,” laughed Hare. “It is snow! It fell from the sky while you were asleep.”',
      ],
      questions: ['What did Hedgehog think when he peeked out of his burrow?', 'Why did Hedgehog call Hare?', 'What was it really?', 'Why did the white fluff turn into water?'],
      dunno: 'Oh… I don’t know that one yet.',
    },
    fr: {
      title: 'Le hérisson et le nuage tombé',
      story: [
        'Un matin, Hérisson regarde hors de son terrier. Tout est blanc et tout doux. « Un nuage est tombé ! » s’écrie Hérisson, effrayé.',
        'Il appelle Lièvre pour remettre ensemble le nuage dans le ciel. Ils prennent plein de duvet blanc dans leurs pattes.',
        'Mais le duvet se met à fondre et se change en eau, parce que leurs pattes sont chaudes.',
        '« Ce n’est pas un nuage, dit Lièvre en riant. C’est de la neige ! Elle est tombée du ciel pendant que tu dormais. »',
      ],
      questions: ['Qu’a pensé Hérisson en regardant hors de son terrier ?', 'Pourquoi Hérisson a-t-il appelé Lièvre ?', 'Qu’est-ce que c’était, en vrai ?', 'Pourquoi le duvet blanc s’est-il changé en eau ?'],
      dunno: 'Oh… Ça, je ne le sais pas encore.',
    },
    es: {
      title: 'El erizo y la nube caída',
      story: [
        'Una mañana, Erizo se asomó a la puerta de su madriguera. Todo estaba blanco y esponjoso. «¡Se ha caído una nube!», se asustó Erizo.',
        'Llamó a Liebre para devolver juntos la nube al cielo. Cogieron un montón de pelusa blanca con las patas.',
        'Pero la pelusa empezó a derretirse y se convirtió en agua, porque tenían las patas calientes.',
        '«Esto no es una nube», se rio Liebre. «¡Es nieve! Cayó del cielo mientras dormías».',
      ],
      questions: ['¿Qué pensó Erizo cuando se asomó a la puerta de su madriguera?', '¿Para qué llamó Erizo a Liebre?', '¿Qué era en realidad?', '¿Por qué la pelusa blanca se convirtió en agua?'],
      dunno: 'Uy… Eso todavía no lo sé.',
    },
    de: {
      title: 'Der Igel und die gefallene Wolke',
      story: [
        'Eines Morgens schaute Igel aus seinem Bau. Alles war weiß und flauschig. „Eine Wolke ist heruntergefallen!“, erschrak Igel.',
        'Er rief Hase, um mit ihm die Wolke zurück in den Himmel zu bringen. Sie nahmen ganz viel weißen Flaum in die Pfoten.',
        'Aber der Flaum fing an zu schmelzen und wurde zu Wasser, weil ihre Pfoten warm waren.',
        '„Das ist keine Wolke“, lachte Hase. „Das ist Schnee! Er ist vom Himmel gefallen, während du geschlafen hast.“',
      ],
      questions: ['Was dachte Igel, als er aus seinem Bau schaute?', 'Warum rief Igel den Hasen?', 'Was war es wirklich?', 'Warum wurde der weiße Flaum zu Wasser?'],
      dunno: 'Oh… Das weiß ich noch nicht.',
    },
  },
};

/** Что делать с уроком сейчас: learn — узнать и объяснять, wait — всё объяснено, экзамен завтра, exam — пора сдавать, done — сдано. */
export function stageOf(row, total, now = new Date()) {
  if (row?.passed_at) return 'done';
  const known = Object.keys(row?.notes ?? {}).length;
  if (row?.tried_at) return known === total ? 'exam' : 'learn'; // пересдача в тот же день, но сначала объяснить непонятое
  if (known && new Date(row.started_at).toDateString() !== now.toDateString()) return 'exam';
  return known === total ? 'wait' : 'learn';
}
