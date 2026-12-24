import { createHmac, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { APP_URL, env } from './server.js';

/** Mini App: проверяет подпись initData и возвращает Telegram id. https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
export function verifyInitData(initData, botToken, now = Date.now() / 1000) {
  const params = new URLSearchParams(initData);
  const given = Buffer.from(params.get('hash') ?? '', 'hex');
  params.delete('hash');
  const check = [...params].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(check).digest();
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error('initData: неверная подпись');
  const age = now - Number(params.get('auth_date'));
  if (!(age < 86400)) throw new Error('initData: устарели');
  const id = JSON.parse(params.get('user') ?? 'null')?.id;
  if (!Number.isSafeInteger(id)) throw new Error('initData: нет user');
  return id;
}

const JWKS = createRemoteJWKSet(new URL('https://oauth.telegram.org/.well-known/jwks.json'));

/** Сайт и PWA: меняет code из Log In With Telegram на id_token и возвращает Telegram id. https://core.telegram.org/bots/telegram-login */
export async function exchangeCode({ code, verifier, redirectUri, clientId, clientSecret }) {
  const res = await fetch('https://oauth.telegram.org/token', {
    method: 'POST',
    headers: { authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64') },
    body: new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: clientId, code_verifier: verifier,
    }),
  });
  if (!res.ok) throw new Error(`oidc token: HTTP ${res.status}`);
  const { payload } = await jwtVerify((await res.json()).id_token, JWKS, { issuer: 'https://oauth.telegram.org', audience: clientId });
  const id = Number(payload.id ?? payload.sub);
  if (!Number.isSafeInteger(id)) throw new Error('oidc: нет id');
  return id;
}

export async function tg(method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  }).then((r) => r.json());
  if (!r.ok) throw new Error(`${method}: ${r.description}`);
}

// passed и d14 — итоги взрослому, остальное питомец пишет ребёнку, а получает взрослый. Из слов ребёнка здесь только имя питомца. Не стыдить и не торопить: питомец не грустит и не ждёт.
export const NOTES = {
  ru: {
    hi: (n) => ['Привет-привет! Машу тебе лапой. Заходи, я покажу, как умею прыгать.', 'Привет! Я сегодня думаю, почему после дождя исчезают лужи. А у тебя есть догадка?'][n % 2],
    how: (n) => ['Как дела? Мне интересно, что сегодня было самым весёлым.', 'Как прошёл твой день? Мне интересно, во что ты сегодня играешь.'][n % 2],
    news: (n) => ['В моей тетради есть свободная страница. Объяснишь мне что-нибудь новое? Хватит трёх минут.', 'Хочу узнать что-то новое! Научишь меня тому, что знаешь?'][n % 2],
    exam: (t) => `У меня экзамен «${t}»! С моим учителем мне не страшно. Поможешь?`,
    d3: (t) => `Ой, я начинаю путать «${t}». Вспомним вместе? Это три минуты.`,
    due14: (t) => `После экзамена «${t}» прошло две недели, и у меня опять всё перепуталось. Поможешь вспомнить?`,
    passed: (t) => `Питомец сдал экзамен «${t}» по объяснениям ребёнка. Посмотрите, что ребёнок рассказал своими словами.`, d14: (t) => `Прошло две недели после экзамена «${t}». Посмотрите, что ребёнок помнит.`,
    stop: 'Больше не присылать: /stop', open: 'Открыть питомца', report: 'Посмотреть итог',
  },
  en: {
    hi: (n) => ['Hi there! I’m waving my paw at you. Come and see how I can jump.', 'Hi! Today I’m wondering why puddles disappear after the rain. Do you have a guess?'][n % 2],
    how: (n) => ['How are you? I’d love to know what the most fun part of today was.', 'How was your day? I’d love to know what you played today.'][n % 2],
    news: (n) => ['There is an empty page in my notebook. Will you explain something new to me? Three minutes is enough.', 'I want to learn something new! Will you teach me something you know?'][n % 2],
    exam: (t) => `I have my exam “${t}”! With my teacher I’m not scared. Will you help me?`,
    d3: (t) => `Oops, I’m starting to mix up “${t}”. Shall we remember it together? It takes three minutes.`,
    due14: (t) => `It has been two weeks since the exam “${t}”, and I’m all mixed up again. Will you help me remember?`,
    passed: (t) => `The pet passed the exam “${t}” using the child’s explanations. See what the child said in their own words.`, d14: (t) => `It has been two weeks since the exam “${t}”. See what the child remembers.`,
    stop: 'Stop these messages: /stop', open: 'Open the pet', report: 'See the summary',
  },
  fr: {
    hi: (n) => ['Coucou ! Je te fais signe de la patte. Viens voir comme je sais sauter.', 'Coucou ! Aujourd’hui, je me demande pourquoi les flaques disparaissent après la pluie. Tu as une idée ?'][n % 2],
    how: (n) => ['Comment ça va ? J’aimerais savoir ce qui était le plus amusant aujourd’hui.', 'Comment s’est passée ta journée ? J’aimerais savoir à quoi tu as joué.'][n % 2],
    news: (n) => ['Il y a une page vide dans mon cahier. Tu m’expliques quelque chose de nouveau ? Trois minutes suffisent.', 'J’ai envie d’apprendre quelque chose de nouveau ! Tu m’apprends un truc que tu sais ?'][n % 2],
    exam: (t) => `J’ai mon examen « ${t} » ! Avec toi, je n’ai pas peur. Tu m’aides ?`,
    d3: (t) => `Oups, je commence à confondre « ${t} ». On s’en souvient ensemble ? Ça prend trois minutes.`,
    due14: (t) => `Deux semaines ont passé depuis l’examen « ${t} », et je confonds tout à nouveau. Tu m’aides à me souvenir ?`,
    passed: (t) => `Le compagnon a réussi l’examen « ${t} » grâce aux explications de l’enfant. Découvrez ce que l’enfant a dit avec ses mots.`, d14: (t) => `Deux semaines ont passé depuis l’examen « ${t} ». Découvrez ce que l’enfant a retenu.`,
    stop: 'Ne plus recevoir ces messages : /stop', open: 'Voir le compagnon', report: 'Voir le bilan',
  },
  es: {
    hi: (n) => ['¡Hola, hola! Te saludo con la pata. Ven a ver cómo salto.', '¡Hola! Hoy me pregunto por qué desaparecen los charcos después de la lluvia. ¿Se te ocurre algo?'][n % 2],
    how: (n) => ['¿Qué tal? Me gustaría saber qué ha sido lo más divertido de hoy.', '¿Qué tal tu día? Me gustaría saber a qué has jugado hoy.'][n % 2],
    news: (n) => ['Hay una página vacía en mi cuaderno. ¿Me explicas algo nuevo? Con tres minutos basta.', '¡Quiero aprender algo nuevo! ¿Me enseñas algo que sepas?'][n % 2],
    exam: (t) => `¡Tengo el examen «${t}»! Contigo no me da miedo. ¿Me ayudas?`,
    d3: (t) => `Uy, empiezo a liarme con «${t}». ¿Lo recordamos juntos? Son tres minutos.`,
    due14: (t) => `Han pasado dos semanas desde el examen «${t}» y me he vuelto a liar. ¿Me ayudas a recordar?`,
    passed: (t) => `La mascota ha aprobado el examen «${t}» gracias a las explicaciones recibidas. Mira lo que ha contado con sus propias palabras.`, d14: (t) => `Han pasado dos semanas desde el examen «${t}». Mira lo que recuerda.`,
    stop: 'No recibir más mensajes: /stop', open: 'Abrir la mascota', report: 'Ver el resumen',
  },
  de: {
    hi: (n) => ['Hallo, hallo! Ich winke dir mit der Pfote. Komm und schau, wie ich springen kann.', 'Hallo! Heute frage ich mich, warum Pfützen nach dem Regen verschwinden. Hast du eine Idee?'][n % 2],
    how: (n) => ['Wie geht es dir? Ich möchte gern wissen, was heute am lustigsten war.', 'Wie war dein Tag? Ich möchte gern wissen, was du heute gespielt hast.'][n % 2],
    news: (n) => ['In meinem Heft ist noch eine Seite frei. Erklärst du mir etwas Neues? Drei Minuten reichen.', 'Ich will etwas Neues lernen! Bringst du mir etwas bei, das du weißt?'][n % 2],
    exam: (t) => `Ich habe meine Prüfung „${t}“! Mit dir habe ich keine Angst. Hilfst du mir?`,
    d3: (t) => `Ups, ich bringe „${t}“ langsam durcheinander. Wollen wir uns zusammen erinnern? Das dauert drei Minuten.`,
    due14: (t) => `Seit der Prüfung „${t}“ sind zwei Wochen vergangen, und ich bringe wieder alles durcheinander. Hilfst du mir beim Erinnern?`,
    passed: (t) => `Das Tierchen hat die Prüfung „${t}“ mit den Erklärungen des Kindes bestanden. Sehen Sie, was das Kind mit eigenen Worten erzählt hat.`, d14: (t) => `Seit der Prüfung „${t}“ sind zwei Wochen vergangen. Sehen Sie, was das Kind noch weiß.`,
    stop: 'Keine Nachrichten mehr: /stop', open: 'Tierchen öffnen', report: 'Ergebnis ansehen',
  },
};

/** Пишет, если взрослый это разрешил. arg — название урока, для hi, how и news — номер дня: по нему чередуются тексты. Сбой не мешает ребёнку: взрослый мог закрыть бота. */
export async function notify(user, kind, arg) {
  if (!user.remind) return;
  const t = NOTES[user.lang] ?? NOTES.en, report = kind === 'passed' || kind === 'd14';
  try {
    await tg('sendMessage', {
      chat_id: Number(user.telegram_id), text: `${report ? '' : user.pet_name + ': '}${t[kind](arg)}\n\n${t.stop}`,
      reply_markup: { inline_keyboard: [[{ text: report ? t.report : t.open, web_app: { url: APP_URL + (report ? '/?report' : '') } }]] },
    });
  } catch (e) { console.warn(e.message); }
}
