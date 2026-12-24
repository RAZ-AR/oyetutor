// Первые вопросы ребёнку. sign — какой знак эмоции появится после ответа (signs.js). Тексты — в lang/<код>.js, раздел intro; записи — intro/<код>/<id>.mp3, их собирает scripts/intro-voice.mjs.
export const INTRO = [
  { id: '1', answers: [{ id: '1a', sign: 'joy' }, { id: '1b', sign: 'love' }] },
  { id: '2', answers: [{ id: '2a', sign: 'gotit' }, { id: '2b', sign: 'laugh' }] },
  { id: '3', answers: [{ id: '3a', sign: 'proud', wear: 'wizard' }, { id: '3b', sign: 'proud', wear: 'snapback' }, { id: '3c', sign: 'proud', wear: 'bow' }] },
];
