// Общий список «по каким вопросам решает родитель». Им пользуются экран согласия и API.
// Включённый переключатель = ребёнок не может изменить это сам, нужен родитель.
export const CONSENT_VERSION = '2026-12-18';

export type DecisionKey = (typeof DECISIONS)[number]['key'];

export const DECISIONS = [
  { key: 'screen_time', title: 'Время в приложении', hint: 'Дневной лимит и «тихие часы», когда занятия недоступны', default: true },
  { key: 'voice', title: 'Голосовой режим', hint: 'Разрешить говорить с персонажем через микрофон', default: true },
  { key: 'voice_storage', title: 'Хранение записей голоса', hint: 'По умолчанию голос не хранится: только текст разговора', default: true },
  { key: 'subjects', title: 'Темы и предметы', hint: 'Какие предметы и темы ребёнок может открывать', default: false },
  { key: 'tutor_link', title: 'Подключение репетитора', hint: 'Кто из взрослых может видеть занятия ребёнка', default: true },
  { key: 'tutor_reports', title: 'Отчёты репетитору', hint: 'Отправлять репетитору карту заблуждений после занятий', default: true },
  { key: 'purchases', title: 'Покупки и подписки', hint: 'Любая оплата только с подтверждения родителя', default: true },
  { key: 'notifications', title: 'Напоминания ребёнку', hint: 'Сообщения от бота: «пора позаниматься», итоги недели', default: false },
  { key: 'social', title: 'Сравнение с другими детьми', hint: 'Рейтинги, турниры, ник, видимый другим. По умолчанию выключено у всех', default: true },
  { key: 'ai_training', title: 'Улучшение ИИ на данных ребёнка', hint: 'Использовать обезличенные разговоры для улучшения продукта', default: true },
] as const;

export const DECISION_KEYS: readonly string[] = DECISIONS.map((d) => d.key);

/** Оставляет только известные ключи с булевыми значениями; пропущенные берёт из default. */
export function normalizeDecisions(input: unknown): Record<DecisionKey, boolean> {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  return Object.fromEntries(
    DECISIONS.map((d) => [d.key, typeof src[d.key] === 'boolean' ? (src[d.key] as boolean) : d.default]),
  ) as Record<DecisionKey, boolean>;
}
