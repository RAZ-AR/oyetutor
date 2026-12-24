// Языки приложения. Тексты лежат в lang/<код>.js, список один для телефона и сервера.
export const LANGS = { en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', ru: 'Русский' };
/** Первый знакомый язык из списка вроде ['pt-BR', 'fr-CA'], иначе английский. */
export const pickLang = (wanted) => wanted.map((l) => String(l ?? '').toLowerCase().split(/[-_]/)[0]).find((l) => Object.hasOwn(LANGS, l)) ?? 'en';
