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

// Сообщения взрослому. Слов ребёнка в них нет: они видны только в приложении.
export const NOTES = {
  ru: { exam: (t) => `Питомец готов к экзамену «${t}» и ждёт своего учителя.`, d3: (t) => `Питомец начал путать «${t}». Три минуты, и ребёнок вспомнит тему вместе с ним.`, passed: (t) => `Питомец сдал экзамен «${t}» по объяснениям ребёнка. Посмотрите, что ребёнок рассказал своими словами.`, d14: (t) => `Прошло две недели после экзамена «${t}». Посмотрите, что ребёнок помнит.`, due14: (t) => `Прошло две недели после экзамена «${t}». Питомец снова всё путает: самое время проверить, что запомнилось.`, open: 'Открыть питомца', report: 'Посмотреть итог' },
  en: { exam: (t) => `The pet is ready for its exam “${t}” and is waiting for its teacher.`, d3: (t) => `The pet is getting “${t}” mixed up. In three minutes the child can recall the topic together with it.`, passed: (t) => `The pet passed the exam “${t}” using the child’s explanations. See what the child said in their own words.`, d14: (t) => `It has been two weeks since the exam “${t}”. See what the child remembers.`, due14: (t) => `It has been two weeks since the exam “${t}”. The pet is mixed up again: a good moment to see what has stuck.`, open: 'Open the pet', report: 'See the summary' },
  fr: { exam: (t) => `Le compagnon est prêt pour son examen « ${t} » et attend son professeur.`, d3: (t) => `Le compagnon commence à confondre « ${t} ». En trois minutes, l’enfant peut se rappeler le sujet avec lui.`, passed: (t) => `Le compagnon a réussi l’examen « ${t} » grâce aux explications de l’enfant. Découvrez ce que l’enfant a dit avec ses mots.`, d14: (t) => `Deux semaines ont passé depuis l’examen « ${t} ». Découvrez ce que l’enfant a retenu.`, due14: (t) => `Deux semaines ont passé depuis l’examen « ${t} ». Le compagnon confond tout à nouveau : c’est le moment de voir ce qui est resté.`, open: 'Voir le compagnon', report: 'Voir le bilan' },
  es: { exam: (t) => `La mascota está lista para su examen «${t}» y espera a su profe.`, d3: (t) => `La mascota empieza a liarse con «${t}». En tres minutos podéis ver qué recuerda.`, passed: (t) => `La mascota ha aprobado el examen «${t}» gracias a las explicaciones recibidas. Mira lo que ha contado con sus propias palabras.`, d14: (t) => `Han pasado dos semanas desde el examen «${t}». Mira lo que recuerda.`, due14: (t) => `Han pasado dos semanas desde el examen «${t}». La mascota vuelve a liarse: buen momento para ver qué se ha quedado.`, open: 'Abrir la mascota', report: 'Ver el resumen' },
  de: { exam: (t) => `Das Tierchen ist bereit für die Prüfung „${t}“ und wartet auf seinen Lehrer oder seine Lehrerin.`, d3: (t) => `Das Tierchen bringt „${t}“ durcheinander. In drei Minuten kann sich das Kind mit ihm zusammen erinnern.`, passed: (t) => `Das Tierchen hat die Prüfung „${t}“ mit den Erklärungen des Kindes bestanden. Sehen Sie, was das Kind mit eigenen Worten erzählt hat.`, d14: (t) => `Seit der Prüfung „${t}“ sind zwei Wochen vergangen. Sehen Sie, was das Kind noch weiß.`, due14: (t) => `Seit der Prüfung „${t}“ sind zwei Wochen vergangen. Das Tierchen bringt wieder alles durcheinander: ein guter Moment, um zu sehen, was geblieben ist.`, open: 'Tierchen öffnen', report: 'Ergebnis ansehen' },
};

/** Пишет взрослому, если он это разрешил. Сбой не мешает ребёнку: взрослый мог закрыть бота. */
export async function notify(user, kind, title) {
  if (!user.remind) return;
  const t = NOTES[user.lang] ?? NOTES.en, report = kind === 'passed' || kind === 'd14';
  try {
    await tg('sendMessage', {
      chat_id: Number(user.telegram_id), text: t[kind](title),
      reply_markup: { inline_keyboard: [[{ text: report ? t.report : t.open, web_app: { url: APP_URL + (report ? '/?report' : '') } }]] },
    });
  } catch (e) { console.warn(e.message); }
}
