// Языки приложения. Тексты лежат в lang/<код>.js, список один для телефона и сервера.
export const LANGS = { en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', ru: 'Русский' };
/** Первый знакомый язык из списка вроде ['pt-BR', 'fr-CA'], иначе английский. */
export const pickLang = (wanted) => wanted.map((l) => String(l ?? '').toLowerCase().split(/[-_]/)[0]).find((l) => Object.hasOwn(LANGS, l)) ?? 'en';

// Частые короткие слова. Слово, общее для двух языков, стоит в обоих и ничего не решает.
const COMMON = Object.entries({
  en: 'the a an and is are was were it its they them he she we you i my to of in on at for from with because when why what how this that there then so not no yes don doesn isn without can do does have has me as or if die hello hi please know think but',
  fr: 'le la les un une des du de et est sont était il elle ils elles on nous vous tu je j c qu l d ai ce ça mon ma mes son sa dans sur pour par avec parce que fait vrai qui quand pourquoi comment pas ne non oui me se en au aux tout tous y a plus mais bonjour salut sais',
  es: 'el la los las un una unos unas de del y e es son era está están él ella ellos yo tú mi mis su sus en por para con porque que qué cuando cómo no sí me se lo le al hay más muy pero como hola sé tiene tienen',
  de: 'der die das den dem des ein eine einen und ist sind war waren es er sie wir ihr ich du mein zu in im an auf am für von mit weil wenn macht wirklich warum was wie nicht nein ja kein so hat haben kann sich aber hallo weiß dass wird werden bei',
}).map(([id, words]) => [id, new Set(words.split(' '))]);
/** На каком языке написано. Неясно («ок», «мама» латиницей) — остаётся прежний язык разговора. */
export function langOf(text, now) {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if ((text.match(/\p{Script=Cyrillic}/gu)?.length ?? 0) * 2 > letters) return 'ru';
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const marks = { es: /[ñ¿¡]/i, de: /[ßäö]/i, fr: /[çœèêàù]/i };
  const scores = COMMON.map(([id, set]) => [words.filter((w) => set.has(w)).length + (marks[id]?.test(text) ? 1 : 0), id]).sort((a, b) => b[0] - a[0]);
  return scores[0][0] > scores[1][0] ? scores[0][1] : now;
}
