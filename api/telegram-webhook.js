// Бот: на /start присылает кнопку приложения, /stop выключает сообщения, на остальное зовёт в приложение: переписку не читаем и не храним. GET ?setup=1 регистрирует вебхук и кнопку меню, повторять безопасно.
import { createHash, timingSafeEqual } from 'node:crypto';
import { APP_URL, body, env, handle, HttpError, sql } from './_lib/server.js';
import { tg } from './_lib/telegram.js';
import { pickLang } from '../public/lang.js';

const secret = () => createHash('sha256').update('webhook:' + env('TELEGRAM_BOT_TOKEN')).digest('hex');
// Кнопка, приветствие, ответ на /stop, ответ на всё остальное.
const TEXTS = {
  en: ['Open my pet', 'Hi! A fluffy pet lives here. It knows nothing and really wants to learn. The child explains, the pet remembers.',
    'OK, I won’t write any more. To turn messages back on, open the pet’s notebook: “For the grown-up”, then “Change settings”.', 'I can’t read messages here. Come to the app and tell me there!'],
  fr: ['Voir mon compagnon', 'Bonjour ! Ici vit un compagnon tout doux. Il ne sait rien et veut tout apprendre. L’enfant explique, le compagnon retient.',
    'D’accord, je n’écris plus. Pour réactiver les messages, ouvrez le cahier du compagnon : « Pour l’adulte », puis « Modifier les réglages ».', 'Ici, je ne sais pas lire les messages. Viens tout me raconter dans l’appli !'],
  es: ['Abrir mi mascota', '¡Hola! Aquí vive una mascota peluda que no sabe nada y quiere aprenderlo todo. El niño o la niña explica y la mascota recuerda.',
    'De acuerdo, no escribiré más. Para volver a activar los mensajes, abre el cuaderno de la mascota: «Para la persona adulta» y «Cambiar los ajustes».', 'Aquí no puedo leer mensajes. ¡Ven a la aplicación y cuéntamelo allí!'],
  de: ['Zum Tierchen', 'Hallo! Hier wohnt ein flauschiges Tierchen. Es weiß noch nichts und will alles lernen. Das Kind erklärt, das Tierchen merkt es sich.',
    'Gut, ich schreibe nicht mehr. Wieder einschalten können Sie die Nachrichten im Heft des Tierchens: „Für Erwachsene“, dann „Einstellungen ändern“.', 'Hier kann ich keine Nachrichten lesen. Komm in die App und erzähl es mir dort!'],
  ru: ['Открыть питомца', 'Привет! Здесь живёт пушистый питомец, который ничего не знает и очень хочет учиться. Ребёнок объясняет, питомец запоминает.',
    'Хорошо, больше не пишу. Включить сообщения снова можно в тетради питомца: «Для взрослого», потом «Поменять настройки».', 'Здесь я читать не умею. Заходи в приложение и расскажи мне всё там!'],
};
const button = (lang) => ({ text: TEXTS[lang][0], web_app: { url: APP_URL } });

export const GET = handle(async (req) => {
  if (new URL(req.url).searchParams.get('setup') !== '1') throw new HttpError(404, 'broken');
  await tg('setWebhook', { url: `${APP_URL}/api/telegram-webhook`, secret_token: secret(), allowed_updates: ['message'] });
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', web_app: { url: APP_URL }, text: '¡Oye Tutor!' } });
  return Response.json({ ok: true });
});

export const POST = handle(async (req) => {
  const given = Buffer.from(req.headers.get('x-telegram-bot-api-secret-token') ?? '');
  const expected = Buffer.from(secret());
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new HttpError(401, 'broken');
  const { message } = await body(req);
  // Служебные сообщения Telegram (разрешили писать, закрепили) тоже приходят сюда: на них не отвечаем.
  if (message?.chat.type === 'private' && (message.text || message.voice)) {
    const lang = pickLang([message.from?.language_code]), stop = message.text?.startsWith('/stop');
    if (stop) await sql`update users set remind = false where telegram_id = ${message.chat.id}`;
    await tg('sendMessage', {
      chat_id: message.chat.id,
      text: TEXTS[lang][stop ? 2 : message.text?.startsWith('/start') ? 1 : 3],
      reply_markup: { inline_keyboard: [[button(lang)]] },
    }).catch((e) => console.warn(e.message)); // бота закрыли: иначе Telegram присылал бы это сообщение снова и снова
  }
  return Response.json({ ok: true });
});
