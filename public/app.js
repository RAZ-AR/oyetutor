import { CATALOG, createPets, shownAs, STICKERS } from './pets.js';
import { stickBar } from './sticking.js';
import { LANGS, pickLang } from './lang.js';
import { asking, gapOf, LESSONS, openCheck, partOf, pickLesson, stageOf } from './lessons.js';
import { inWeek, lockOf, offerOf, PER_WEEK, TROPHIES } from './rewards.js';
import { createSigns } from './signs.js';
import { createGames } from './games.js';
import { canRecord, play, record, sfx, stopPlaying, unlock } from './audio.js';

const $ = (s, root = document) => root.querySelector(s);
const PARTS = ['coat', 'scene', 'head', 'neck', 'face', 'stickers'];
const MAX_RECORD_MS = 60000;
const PAGE = '#e3e3e3'; // как в app.css
// Верх каждого фона, чтобы шапка Telegram и полоска телефона его продолжали. На тёмных текст белый.
const SCENE_TOP = { sky: '#69c6ec', studio: '#284e5f', snow: '#6d91b0', meadow: '#8db6d8', sunset: '#8b5e8d', night: '#0c1543', party: '#c57897' };
const DARK = ['studio', 'sunset', 'night'];

let token, me, pets, tg;
let lang, T; // язык ребёнка и его тексты из lang/*.js
let adult, A; // то же для взрослого: вход, согласие, настройки, итог и раздел в тетради
let spoken; // язык, на котором ребёнок говорит с питомцем: может отличаться от языка приложения
let history = []; // последние реплики, живут только до закрытия приложения

// ---------- сервер ----------
async function api(path, opts = {}) {
  let res;
  try {
    res = await fetch('/api/' + path, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: { ...(token && { authorization: 'Bearer ' + token }), ...(opts.body && { 'content-type': 'application/json' }) },
      body: opts.body && JSON.stringify(opts.body),
    });
  } catch {
    throw new Error(words().errors.offline);
  }
  if (opts.raw && res.ok) return res.arrayBuffer();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(words().errors[data.error] ?? words().errors.broken), { status: res.status });
  return data;
}

/** Где ребёнок остановился: только название экрана. Сбой никому не мешает. */
const seen = (name, lesson, ms) => api('event', { body: { name, lesson, ms } }).catch(() => {});

// ---------- язык ----------
const GROWN = '#login, #consent, #report, #notebook details';
/** Чьи слова сейчас нужны: ошибка на экране взрослого — на его языке. */
const words = () => (['login', 'consent', 'report'].some((s) => !$('#' + s).hidden) || $('#notebook').open ? A : T);
const textsOf = async (id) => (await import(`./lang/${id}.js`)).default;
/** id — язык ребёнка, mine — язык взрослого. */
async function setLang(id, mine = id) {
  [T, A] = await Promise.all([textsOf(id), textsOf(mine)]);
  if (id !== lang) history = []; // продолжать прежний разговор на другом языке странно
  lang = spoken = document.documentElement.lang = id;
  adult = mine;
  for (const e of document.querySelectorAll(GROWN)) e.lang = adult;
  for (const [attr, set] of [['t', (e, v) => { e.textContent = v; }], ['label', (e, v) => e.setAttribute('aria-label', v)], ['hint', (e, v) => { e.placeholder = v; }]]) {
    for (const e of document.querySelectorAll(`[data-${attr}]`)) set(e, (e.closest(GROWN) ? A : T).ui[e.dataset[attr]]);
  }
  for (const s of document.querySelectorAll('.lang select')) s.value = adult;
  consentTexts();
  const day = new Intl.DateTimeFormat(adult, { weekday: 'short', timeZone: 'UTC' }), full = new Intl.DateTimeFormat(adult, { weekday: 'long', timeZone: 'UTC' });
  $('#plan .days').replaceChildren(...[1, 2, 3, 4, 5, 6, 7].map((n) => { // 1 января 2024 — понедельник
    const date = Date.UTC(2024, 0, n), box = document.createElement('label'), input = Object.assign(document.createElement('input'), { type: 'checkbox', name: 'plan', value: n, checked: planned().includes(n), ariaLabel: full.format(date) });
    box.append(input, el('span', day.format(date)));
    return box;
  }));
}
const childLang = (id) => { for (const b of document.querySelectorAll('[name=lang]')) b.checked = b.value === id; };
for (const s of document.querySelectorAll('.lang select')) { // взрослый меняет свой язык: экран сразу на нём
  s.append(...Object.entries(LANGS).map(([id, name]) => new Option(name, id)));
  s.onchange = async () => {
    try {
      await setLang(me?.consent ? lang : s.value, s.value);
      if (!me?.consent) { // до согласия второй язык идёт за первым, пока его не выбрали сами
        localStorage.lang = adult;
        if (!childPicked) childLang(adult);
      }
    } catch (e) {
      console.warn(e); // нет интернета: остаёмся на прежнем языке
      s.value = adult;
    }
  };
}
let childPicked = false;
$('#tongue .langs').append(...Object.entries(LANGS).map(([id, name]) => {
  const box = document.createElement('label'), input = Object.assign(document.createElement('input'), { type: 'radio', name: 'lang', value: id, onchange: () => { childPicked = true; } }), text = Object.assign(document.createElement('span'), { textContent: name, lang: id });
  box.append(input, text);
  return box;
}));
/** Дни занятий: отмеченные на экране, а до него сохранённые. */
const planned = () => {
  const boxes = [...document.querySelectorAll('[name=plan]')];
  return boxes.length ? boxes.filter((b) => b.checked).map((b) => +b.value) : me?.plan ?? [2, 5];
};
$('[name=remind]').onchange = (e) => { $('#plan').hidden = !e.target.checked; };
/** Название вещи, цвета или питомца. Русские названия лежат в самом каталоге. */
const nameOf = (part, o) => T.names?.[shownAs(part, me?.pet)][o.id] ?? o.name;

// ---------- экраны ----------
const screens = ['loading', 'error', 'login', 'consent', 'all', 'choose', 'story', 'report', 'home'];
function show(id) {
  for (const s of screens) $('#' + s).hidden = s !== id;
  const sky = id === 'choose' || id === 'home';
  $('#pet').hidden = !sky;
  $('#signs').hidden = !sky;
  theme(sky);
}

function theme(sky) {
  const scene = SCENE_TOP[me?.look?.scene] ? me.look.scene : 'sky', color = sky ? SCENE_TOP[scene] : PAGE;
  document.body.classList.toggle('dark', sky && DARK.includes(scene));
  $('#pet').style.background = SCENE_TOP[scene]; // пока модель грузится
  $('[name=theme-color]').content = color;
  if (tg?.isVersionAtLeast('6.9')) tg.setHeaderColor(color);
}

function fail(message) {
  $('#error p').textContent = message;
  show('error');
}
$('#error button').onclick = () => location.replace('/');

function next() {
  if (!me.pet) { // пока взрослый читает, питомцы загружаются
    prepare({ pet: CATALOG.pets[0].id, outfit: me.look });
    pets.preload();
  }
  if (!me.consent) return openConsent();
  if (!me.pet) return openChoose();
  seen('open');
  if (new URLSearchParams(location.search).has('report')) return openReport();
  openHome();
}

/** Знаки эмоций над головой питомца. */
const sign = createSigns($('#signs'), { crown: () => pets?.crown(), onGlow: (k) => pets?.setGlow(k), onBusy: (on) => pets?.setRoom(on) });

/** Питомец один на всё приложение, создаётся при первой надобности. */
function prepare(opts) {
  pets ??= createPets($('#pet'), {
    onMood: (mood) => sign(mood),
    onBusy(k) {
      $('#coming').hidden = k === null;
      steps($('#coming .paws'), k ?? 0);
    },
    onReady(id) {
      $('#pet').dataset.ready = id ?? '';
      if (id && !$('#play').hidden) openPlay(); // играть позвали раньше, чем он прибежал: теперь видно, есть ли у него мяч
    },
    onStick(list, chosen) {
      const moved = JSON.stringify(list) !== JSON.stringify(me.look.stickers);
      me.look = { ...me.look, stickers: list };
      drawStick(chosen);
      if (moved) saveLook();
    },
    onError(e, what) {
      console.warn(e);
      if (what === 'item') bubble.textContent = T.noItem;
      else fail(/WebGL|Графика/.test(e.message) ? T.noGraphics : T.noPet);
    },
  });
  pets.setOutfit(opts.outfit);
  pets.setPet(opts.pet);
}
function stage(opts, panel) {
  prepare(opts);
  inset(panel);
}

/** Сколько занято текстом сверху и кнопками снизу: питомец встаёт между ними, а фон внизу тает в серый. */
function inset(panel) {
  const text = $('#closet').hidden && $('#play').hidden ? $(panel.closest('#choose') ? '#choose .bubble' : '.talk') : null;
  pets.setInsets(text ? text.getBoundingClientRect().bottom : 24, panel.offsetHeight + 12);
  $('#pet').style.setProperty('--panel', panel.offsetHeight + 'px');
}

/** Крупный план, как в видеозвонке: видны голова и часть туловища. */
let near = false, leave;
function closeUp(on) {
  clearTimeout(leave);
  near = on;
  pets.setClose(on);
  inset($('.controls'));
}
// Длинный ответ сверху или снизу не должен закрывать лицо.
const watch = new ResizeObserver(() => pets && !$('#home').hidden && inset($('.controls')));
watch.observe($('.talk'));
watch.observe($('.controls'));

// ---------- вход ----------
/** Номер действия: повтор после обрыва связи уходит с тем же номером, и сервер не засчитает его дважды. */
const newId = () => b64url(crypto.getRandomValues(new Uint8Array(12)));
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

$('#login button').onclick = async () => {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.login = JSON.stringify({ verifier, state });
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  location.href = '/api/login?' + new URLSearchParams({ state, challenge });
};

async function loadTelegram() {
  if (!location.hash.includes('tgWebApp') && !sessionStorage.__telegram__initParams) return;
  await new Promise((ok, no) => {
    document.head.append(Object.assign(document.createElement('script'), { src: 'https://telegram.org/js/telegram-web-app.js', onload: ok, onerror: no }));
  });
  if (!window.Telegram.WebApp.initData) return;
  tg = window.Telegram.WebApp;
  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast('7.7')) tg.disableVerticalSwipes();
}

async function signIn(body) {
  ({ token, me } = await api('auth', { body }));
  if (!tg) localStorage.token = token; // в Telegram вход при каждом открытии, хранить нечего
}

/** Языки из профиля. У тех, кто пришёл раньше, он один на двоих. */
const familyLang = async () => { if (me.lang && (me.lang !== adult || (me.childLang ?? me.lang) !== lang)) await setLang(me.childLang ?? me.lang, me.lang); };

async function start() {
  try {
    await loadTelegram();
    await setLang(pickLang([localStorage.lang, tg?.initDataUnsafe.user?.language_code, ...navigator.languages]));
    if (tg) await signIn({ initData: tg.initData });
    else if (location.pathname === '/auth/callback') {
      const q = new URLSearchParams(location.search), saved = JSON.parse(localStorage.login ?? '{}');
      localStorage.removeItem('login');
      window.history.replaceState(null, '', '/');
      if (!q.get('code') || !saved.state || q.get('state') !== saved.state) return show('login');
      await signIn({ code: q.get('code'), verifier: saved.verifier });
    } else {
      token = localStorage.token;
      if (!token) return show('login');
      me = await api('me');
    }
    await familyLang(); // языки семьи важнее языка телефона
    next();
  } catch (e) {
    if (e.status === 401 && !tg) {
      localStorage.removeItem('token');
      return show('login');
    }
    if (!T) { // не загрузились даже тексты
      $('#error button').textContent = '↻';
      return fail('No internet');
    }
    fail(e.message ?? T.errors.telegram);
  }
}

// ---------- согласие и выбор питомца ----------
/** Отправка формы: кнопка ждёт ответа, ошибка видна рядом с ней. */
function onSubmit(form, send, then) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    unlock(); // звук разрешён только из нажатия
    const btn = $('.main', form);
    btn.disabled = true;
    $('.form-error', form)?.remove();
    try {
      await saving; // иначе профиль вернётся с прежним нарядом
      me = await api('me', { method: 'PATCH', body: send(new FormData(form)) });
      await then();
    } catch (err) {
      btn.before(Object.assign(document.createElement('p'), { className: 'form-error', role: 'alert', textContent: err.message }));
    }
    btn.disabled = false;
  };
}

/** Один экран на два случая: знакомство с взрослым и настройки. В настройках согласие уже дано, и можно уйти, ничего не меняя. */
let settings = false;
function consentTexts() {
  $('#consent h1').textContent = A.ui[settings ? 'settingsTitle' : 'consentTitle'];
  $('#consent .main').textContent = A.ui[settings ? 'save' : 'handOver'];
}
function openConsent(on = false) {
  settings = on;
  consentTexts();
  $('#consent header button').hidden = !on;
  $('#agree').hidden = on;
  $('[name=agree]').checked = on;
  childPicked = on;
  childLang(lang);
  $('#consent .form-error')?.remove();
  show('consent');
  $('#consent').scrollTop = 0;
}
$('#consent header button').onclick = async () => {
  await familyLang().catch(console.warn);
  openHome();
};

onSubmit($('#consent form'), (f) => {
  // Без этого разрешения бот не может написать первым.
  if (f.has('remind') && tg?.isVersionAtLeast('6.9')) tg.requestWriteAccess();
  return { consent: true, age: f.get('age'), mic: f.has('mic'), remind: f.has('remind'), plan: planned(), lang: adult, childLang: f.get('lang'), tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
}, async () => {
  localStorage.lang = adult; // чтобы и до входа экран был на нём
  await familyLang();
  if (settings) openHome();
  else openChoose();
});

/** Дорожка следов. Закрашенных столько, сколько уже пройдено (0…1). */
const PAWS = 6;
for (const p of document.querySelectorAll('.paws')) p.innerHTML = `<svg viewBox="0 0 100 100"><path d="${STICKERS.paw[0][0]}"/></svg>`.repeat(p.id === 'week' ? PER_WEEK : PAWS);
function steps(paws, k) {
  [...paws.children].forEach((p, i) => p.classList.toggle('on', i < 1 + k * (PAWS - 1)));
}

/** Готовая запись. fresh — нужна ли она ещё, когда загрузилась. */
async function clip(url, text, fresh) {
  try {
    const res = await fetch(url);
    if (res.ok && fresh()) await play(await res.arrayBuffer(), text, () => {}, lang);
  } catch (e) { console.warn(e); }
}

let chosen;
let first; // питомца ещё не было: сразу после выбора он начинает урок, а имя и наряды потом
onSubmit($('#choose form'), (f) => ({ pet: chosen, name: f.get('name') }), () => {
  openHome();
  if (first) seen('meet'), startLesson();
});

function pick(id) {
  chosen = id;
  first = !me.pet;
  $('#choose h1').textContent = nameOf('pets', CATALOG.pets.find((o) => o.id === id));
  $('#choose .main').textContent = T.ui[id === me.pet ? 'done' : 'meet'];
  $('#choose .field').hidden = first;
  $('#choose [name=name]').value = me.name ?? T.defaultName;
  show('choose');
  stage({ pet: id, outfit: me.look }, $('#choose .panel'));
  pets.setMood('joy');
  $('#all .pets').replaceChildren(); // живые картинки не крутятся, пока их не видно
}

/** Все питомцы плиткой во весь экран. Картинки живые, сняты с самих питомцев (scripts/lab/tiles.py): семь 3D сразу телефон не потянет. */
function openChoose() {
  const now = $('#choose').hidden ? me.pet : chosen;
  $('#all .pets').replaceChildren(...CATALOG.pets.map((o) => {
    const b = document.createElement('button');
    b.innerHTML = `<picture><source media="(prefers-reduced-motion: reduce)" srcset="${o.image}"><img src="${o.live}" alt=""></picture><span></span>`;
    $('img', b).onerror = (e) => { e.target.onerror = null; e.target.src = o.image; }; // живая не загрузилась — хватит обычной
    $('span', b).textContent = nameOf('pets', o);
    b.disabled = !!me.petNext && o.id !== me.pet;
    b.ariaCurrent = o.id === now;
    b.style.background = o.color;
    b.onclick = () => pick(o.id);
    return b;
  }));
  if (!me.pet && $('#choose').hidden) seen('choose');
  $('#all header button').hidden = !me.pet;
  $('#pet-rule').hidden = !me.pet || me.petFree;
  $('#pet-rule').textContent = me.petNext ? T.petWait(new Date(me.petNext).toLocaleDateString(lang, { day: 'numeric', month: 'long' })) : T.petRule;
  show('all');
  $('#all').scrollTop = 0;
  $('#all h1').focus();
}
$('#open-all').onclick = openChoose;
$('#all header button').onclick = () => {
  $('#all .pets').replaceChildren();
  openHome();
};

// ---------- дом и разговор ----------
const bubble = $('#bubble'), mic = $('#mic'), typeForm = $('#type');
let state = 'idle', recorder, timer, retry;
let praise = null; // занятие только что засчитано: дома питомец поблагодарит
let teaching = null; // идёт урок, записи попадают в него: { part — до какого абзаца ребёнок узнал историю }
let checking = null; // питомец путает, ребёнок поправляет: { stage, q — номер вопроса с нуля }

/** Питомец слушает, думает или включается микрофон (open): уходить с экрана нельзя. */
const busy = () => state !== 'idle' && state !== 'talk';

function setState(s, mood) {
  state = s;
  if (s !== 'idle') $('#topics').hidden = true;
  else if (checking) chips([[checking.stage === 'before' || checking.q === story().questions.length ? T.check.unknown : T.check.forgot, () => send({ skip: true })]]);
  else if (teaching) chips([[T.lesson.peek, () => { seen('peek', LESSON); openStory(gap()); }], [T.lesson.later, openHome]]);
  const say = s === 'think' || s === 'listen' ? s : retry ? 'retry' : me.mic ? 'idle' : 'type';
  $('span', mic).textContent = T.mic[say];
  mic.classList.toggle('on', s === 'listen');
  mic.disabled = s === 'think';
  $('button', typeForm).disabled = s === 'think' || s === 'listen';
  $('#keyboard').hidden = !me.mic;
  pets.setMood(mood ?? { idle: 'calm', listen: 'listen', think: 'think', talk: 'calm' }[s]);
  if (s !== 'idle') closeUp(true);
  else if (near) { // разговор обычно продолжается, поэтому питомец отходит не сразу
    clearTimeout(leave);
    leave = setTimeout(() => { closeUp(false); pets.setMood('calm'); }, 12000);
  }
}

/** Кнопки над микрофоном: [надпись, что сделать, главная ли]. */
function chips(list) {
  $('#topics').replaceChildren(...list.map(([text, act, now]) => {
    const b = Object.assign(document.createElement('button'), { textContent: text, className: now ? 'now' : '' });
    b.onclick = () => { unlock(); act(); };
    return b;
  }));
  $('#topics').hidden = false;
}

/** Темы на выбор: есть чем заняться, пока питомец бежит, и с чего начать, когда он прибежал. */
function offerTopics() {
  const now = [...(offerOf(me).length ? [[T.week.open, openGift, true]] : []), ...lessonChips()];
  if (me.name === T.defaultName && Object.values(me.lessons).some((r) => Object.keys(r.notes).length)) now.push([T.nameMe, () => pick(me.pet)]);
  const some = T.topics.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).slice(0, now.length ? 2 : 3).map(([, t]) => t);
  now.push([T.play.open, openPlay]);
  chips([...now, ...some.map(([name, question]) => [name, () => {
    $('#topics').hidden = true;
    begin(name, question);
  }])]);
}

/** Питомец задал первый вопрос и ждёт рассказа. */
function begin(topic, question) {
  bubble.textContent = question;
  history = [{ role: 'user', content: T.tellAbout(topic) }, { role: 'assistant', content: question }];
  pets.setMood('listen');
  closeUp(true);
  (me.mic ? mic : $('input', typeForm)).focus();
  if (!me.mic) toggleTyping(true);
}

function openHome() {
  show('home');
  closeCloset(); // проверка памяти может начаться, пока ребёнок наряжает питомца
  stopPlaying();
  teaching = null;
  checking = null;
  LESSON = pickLesson(me.lessons);
  $('#home').classList.remove('exam');
  $('#learned').hidden = $('#heard').hidden = $('#question').hidden = true;
  $('#home h1').textContent = me.name;
  bubble.textContent = praise ?? lessonGreeting() ?? T.greet(me.facts.length);
  praise = null;
  drawWeek();
  retry = null;
  offerTopics();
  stage({ pet: me.pet, outfit: me.look }, $('.controls'));
  setState('idle');
}

/** Домой, но с тем же уроком: openHome выбирает урок заново. */
function stayInLesson() {
  const id = LESSON;
  openHome();
  LESSON = id;
}

function toggleTyping(on) {
  typeForm.hidden = !on;
  inset($('.controls'));
  if (on) $('input', typeForm).focus();
}
$('#keyboard').onclick = () => toggleTyping(typeForm.hidden);

mic.onclick = async () => {
  unlock();
  stopPlaying();
  pets.hush();
  if (state === 'listen') return finishRecording();
  if (retry) return send(retry);
  if (!me.mic) return toggleTyping(true);
  const topics = $('#topics').hidden;
  // Сразу, не дожидаясь микрофона: перебитая реплика не должна запустить следующий вопрос, а ребёнок — уйти с экрана.
  turn++;
  state = 'open';
  $('#topics').hidden = $('button', typeForm).disabled = true;
  try {
    if (!canRecord()) throw new Error('no recorder');
    mic.disabled = true;
    closeUp(true); // не ждём, пока включится микрофон
    recorder = await record((v) => mic.style.setProperty('--level', v));
  } catch (e) {
    console.warn(e);
    seen('nomic');
    $('#topics').hidden = topics;
    setState('idle');
    bubble.textContent = T.noMic;
    return toggleTyping(true);
  }
  $('#learned').hidden = $('#heard').hidden = true;
  bubble.textContent = T.listening;
  setState('listen');
  timer = setTimeout(finishRecording, MAX_RECORD_MS);
};

async function finishRecording() {
  if (state !== 'listen') return;
  clearTimeout(timer);
  setState('think');
  const audio = await recorder.stop().catch(() => null);
  if (audio) return send({ audio });
  setState('idle', 'confused');
  bubble.textContent = T.silence;
}

typeForm.onsubmit = (e) => {
  e.preventDefault();
  const input = $('input', typeForm), text = input.value.trim();
  if (!text || busy()) return;
  unlock();
  stopPlaying();
  pets.hush();
  input.value = '';
  input.blur();
  send({ text });
};

let turn = 0;
async function send(message) {
  const mine = ++turn, asked = checking, sent = performance.now(), answered = () => seen('reply', asked || teaching ? LESSON : undefined, Math.round(performance.now() - sent));
  message.try ??= newId();
  retry = null;
  $('#learned').hidden = true;
  if (message.text) showHeard(message.text);
  bubble.textContent = T.thinking;
  setState('think');
  let r;
  try {
    r = await api('talk', { body: { ...message, lang: spoken, ...(asked ? { check: { lesson: LESSON, stage: asked.stage, question: asked.q, skip: message.skip, held: message.held, sure: message.sure, try: message.try } } : { history, ...(teaching && { lesson: LESSON, ...teaching }) }) } });
  } catch (e) {
    if (e.status !== 429) retry = message; // сказанное не теряется
    bubble.textContent = e.message;
    return setState('idle', e.status === 429 ? 'sleepy' : 'confused');
  }
  spoken = r.lang ?? spoken;
  if (asked) return checked(r, asked, mine, answered);
  if (!r.heard) {
    bubble.textContent = T.unclear;
    return setState('idle', 'confused');
  }
  history = [...history, { role: 'user', content: r.heard }, { role: 'assistant', content: r.text }].slice(-8);
  me.facts = r.facts;
  const counted = count(r);
  const noted = r.lessons && JSON.stringify(r.lessons) !== JSON.stringify(me.lessons);
  if (r.lessons) me.lessons = r.lessons;
  // Ответ показываем вместе с голосом. Если озвучка не удалась, остаётся текст.
  const sound = await api('voice', { body: { voice: r.voice }, raw: true }).catch(() => null);
  if (mine !== turn || state !== 'think') return;
  answered();
  showHeard(r.heard);
  bubble.textContent = r.text;
  const covered = teaching && gap() < 0;
  if (r.learned) {
    note(counted ? T.week.counted : T.learned);
  } else if (noted) note(covered ? T.lesson[step() === 'exam' ? 'coveredNow' : 'covered'] : T.lesson.noted(Object.keys(row().notes).length, story().questions.length));
  setState('talk', r.mood);
  await speak(sound, r.text, r.mood);
  if (mine !== turn || state !== 'talk') return; // ребёнок уже начал говорить снова
  pets.hush();
  if (covered) teaching = null;
  setState('idle', counted || covered ? 'joy' : r.mood);
  if (covered && !row().tried_at && openCheck(row(), LESSONS[LESSON], 'mix') >= 0) return askCheck('mix'); // питомец сразу пробует повторить и путает
  if (teaching && LESSONS[LESSON].where[gap()] > teaching.part) return chips([[T.lesson.further, () => openStory(), true], [T.lesson.later, openHome]]);
  if (covered) return chips([step() === 'exam' ? [T.lesson.toExam, openExam, true] : [T.lesson.home, openHome, true]]);
  if (counted) chips([offerOf(me).length ? [T.week.open, openGift, true] : [T.lesson.home, openHome, true]]);
}

/** Взрослый ушёл на другой экран: то, что шло после реплики, уже не продолжается. */
function leaveTalk() {
  turn++;
  stopPlaying();
  pets.hush();
}

/** Питомец говорит вслух. Без звука остаётся время прочитать. */
async function speak(sound, text, mood, voice = spoken) {
  try {
    if (!sound) throw new Error('no sound');
    await play(sound, text, (speech) => pets.say({ ...speech, mood }), voice);
  } catch {
    await new Promise((ok) => setTimeout(ok, 1200 + text.length * 45));
  }
}

// ---------- неделя и награды ----------
/** Вещь каталога по ключу «часть/id». */
const thing = (key) => {
  const [part, id] = key.split('/');
  return { part, ...CATALOG[shownAs(part, me.pet)].find((o) => o.id === id) };
};
const today = () => new Date().toLocaleDateString('sv');

/** Сервер засчитал занятие: r.days есть только тогда. */
function count(r) {
  if (!r.days) return false;
  me.days = r.days;
  const n = inWeek(me.days, me.days.at(-1));
  praise = offerOf(me).length ? T.week.gift : n < PER_WEEK ? T.week.more : T.week.thanks;
  drawWeek();
  return true;
}

function drawWeek() {
  const n = Math.min(inWeek(me.days, today()), PER_WEEK), paws = $('#week');
  [...paws.children].forEach((p, i) => p.classList.toggle('on', i < n));
  paws.ariaLabel = T.week.label(n, PER_WEEK);
}

/** Награды за уроки: какая появилась после before — прежних уроков. */
const trophySince = (before) => Object.keys(TROPHIES).find((k) => TROPHIES[k](me.lessons) && !TROPHIES[k](before) && !me.gifts.includes(k));

function openGift() {
  stopPlaying();
  bubble.textContent = T.week.choose;
  $('#learned').hidden = $('#heard').hidden = true;
  setState('idle', 'joy');
  const offer = offerOf(me).map(thing);
  chips(offer.map((o) => [nameOf(o.part, o), () => takeGift(o)]));
  [...$('#topics').children].forEach((b, i) => {
    const icon = Object.assign(document.createElement('i'), { innerHTML: offer[i].icon ?? '' });
    if (offer[i].swatch) icon.style.background = offer[i].swatch;
    b.className = 'gift';
    b.prepend(icon);
  });
}

/** Подарок сразу на питомце. */
async function takeGift(o) {
  const key = `${o.part}/${o.id}`, look = { ...me.look, [o.part]: o.id };
  for (const b of $('#topics').children) b.disabled = true;
  try {
    await saving; // прежний наряд не должен сохраниться поверх нового
    me = await api('me', { method: 'PATCH', body: { gift: key, look } });
  } catch (e) {
    openGift();
    bubble.textContent = e.message;
    return;
  }
  praise = T.week.worn;
  openHome();
  pets.setMood('proud');
}

function note(text) {
  $('#learned').textContent = text;
  $('#learned').hidden = false;
}

function showHeard(text) {
  $('#heard').textContent = text;
  $('#heard').hidden = !typeForm.hidden; // напечатанное ребёнок и так знает, а место на экране занимает лицо питомца
}

// ---------- урок и экзамен ----------
let LESSON; // выбирается каждый раз, когда ребёнок возвращается домой
let reading = null, shown; // reading — какое чтение вслух идёт, shown — [с какого, до какого] абзаца видно
const story = () => LESSONS[LESSON][lang], row = () => me.lessons[LESSON];
const step = () => stageOf(row(), LESSONS[LESSON]);
const gap = () => gapOf(row(), LESSONS[LESSON]);
/** До экзамена история идёт частями, после него ребёнок знает её всю. */
const inParts = () => !row()?.tried_at && gap() >= 0;

const known = () => Object.keys(row()?.notes ?? {}).length;

function lessonGreeting() {
  const { ask, more, wait, exam, retake } = T.lesson, { title } = story();
  return { learn: (known() ? more : ask)(title), wait, exam: row()?.tried_at ? retake : exam(title), d3: T.check.due(title), d14: T.check.due(title) }[step()];
}

function lessonChips() {
  const recall = [[T.check.go, () => askCheck(step()), true]];
  return {
    learn: [known() ? [T.lesson.go, () => (inParts() ? openStory() : teach()), true] : [T.lesson.read, startLesson, true]],
    d3: recall, d14: recall,
    exam: [[T.lesson.toExam, openExam, true]],
  }[step()] ?? [];
}

/** Урок о настоящем знании начинается с ошибки питомца: ребёнок сразу учит, а потом видно, что изменилось. */
const startLesson = () => (LESSONS[LESSON].before !== undefined && !row()?.checks.before ? askCheck('before') : openStory());

/** История или её очередная часть. peek — номер вопроса, на который надо подсмотреть ответ: его абзац выделен. */
function openStory(peek = -1) {
  if (peek < 0) seen('story', LESSON);
  stopPlaying();
  pets.hush();
  const { title, story: text } = story(), { where, talkAt } = LESSONS[LESSON], here = [...where, talkAt][peek] ?? -1;
  shown = inParts() ? partOf(LESSONS[LESSON], text.length, where[gap()]) : [0, text.length];
  $('#story h1').textContent = title;
  $('#story-text').replaceChildren(...text.slice(...shown).map((t, i) => {
    const p = document.createElement('p');
    p.append(i + shown[0] === here ? Object.assign(document.createElement('mark'), { textContent: t }) : t);
    return p;
  }));
  $('#story-done').textContent = peek >= 0 ? T.lesson.back : T.lesson.know;
  $('#listen').textContent = T.ui.listen;
  show('story');
  $('#story').scrollTop = 0;
  $('#story h1').focus();
  $('#story mark')?.scrollIntoView({ block: 'center' });
}
$('#listen').onclick = async () => {
  unlock();
  stopPlaying();
  const mine = reading = reading ? null : {};
  if (!mine) return;
  $('#listen').textContent = T.lesson.stop;
  for (let i = shown[0]; i < shown[1] && reading === mine; i++) await clip(`/lesson/${LESSON}/${lang}/p${i + 1}.mp3`, '', () => reading === mine);
  if (reading !== mine) return;
  reading = null;
  $('#listen').textContent = T.ui.listen;
};
$('#story-done').onclick = () => {
  unlock();
  reading = null;
  if (checking) askCheck(checking.stage, checking.q);
  else teach();
};

function teach() {
  seen('teach', LESSON);
  stayInLesson();
  teaching = { part: inParts() ? LESSONS[LESSON].where[gap()] : undefined };
  setState('idle');
  begin(story().title, story().questions[gap()]);
}

function openExam() {
  stayInLesson();
  $('#home').classList.add('exam');
  toggleTyping(false);
  bubble.textContent = T.lesson.guess;
  pets.setMood('worried');
  chips(story().questions.map((_, i) => [i + 1, () => runExam(i + 1)]));
}

async function runExam(guess, attempt = newId()) {
  const { questions } = story(), before = me.lessons;
  bubble.textContent = T.thinking;
  setState('think', 'worried');
  let r;
  try {
    r = await api('talk', { body: { exam: LESSON, lang, try: attempt } });
  } catch (e) {
    bubble.textContent = e.message;
    setState('idle', 'confused');
    return chips([[T.mic.retry, () => runExam(guess, attempt)], [T.lesson.home, openHome]]);
  }
  me.facts = r.facts;
  me.lessons = r.lessons;
  count(r);
  // Билеты на озвучку действуют по очереди, поэтому и загружаем друг за другом.
  let last = Promise.resolve();
  const sounds = r.answers.map((a) => (last = last.then(() => api('voice', { body: { voice: a.voice }, raw: true })).catch(() => null)));
  for (const [i, a] of r.answers.entries()) {
    const mood = a.ok ? 'gotit' : 'confused';
    $('#question').replaceChildren(Object.assign(document.createElement('b'), { textContent: T.lesson.question(i + 1, questions.length) }), questions[i]);
    $('#question').hidden = false;
    $('#learned').hidden = true;
    bubble.textContent = '…';
    setState('think');
    const [sound] = await Promise.all([sounds[i], clip(`/lesson/${LESSON}/${lang}/q${i + 1}.mp3`, '', () => true), new Promise((ok) => setTimeout(ok, 1600))]);
    bubble.textContent = a.text;
    setState('talk', mood);
    await speak(sound, a.text, mood, a.lang);
    pets.hush();
    setState('idle', mood);
    note(a.ok ? T.lesson.right : T.lesson.wrong);
    await new Promise((ok) => chips([[T.lesson.next, ok, true]]));
  }
  const right = r.answers.filter((a) => a.ok).length, prize = trophySince(before);
  $('#question').hidden = $('#learned').hidden = true;
  bubble.textContent = r.passed ? T.lesson.passed : T.lesson.failed(right, questions.length);
  if (prize) note(T.prize(nameOf(prize.split('/')[0], thing(prize))));
  else if (right === guess) note(T.lesson.guessed);
  setState('idle', r.passed ? 'proud' : 'shy');
  chips(r.passed ? [[T.lesson.home, openHome, true]] : [[T.lesson.explain, teach, true], [T.lesson.together, () => openStory(gap())], [T.lesson.later, openHome]]);
}

// ---------- питомец путает, ребёнок поправляет ----------
/** Питомец ошибается вслух: до урока придумывает, потом вспоминает неверно. q — повторить этот вопрос. */
async function askCheck(stage, q = stage === 'before' ? LESSONS[LESSON].before : openCheck(row(), LESSONS[LESSON], stage)) {
  stayInLesson();
  const mine = checking = { stage, q }, before = stage === 'before', wrong = before ? LESSONS[LESSON][spoken].guess : asking(spoken, LESSONS[LESSON][spoken], q);
  if (before) seen('guess', LESSON);
  bubble.textContent = wrong;
  const mood = before ? 'gotit' : 'confused';
  setState('idle', mood);
  closeUp(true);
  if (!me.mic) toggleTyping(true);
  try {
    const { voice } = await api('talk', { body: { lang: spoken, check: { lesson: LESSON, stage, question: q, ask: true } } });
    const sound = await api('voice', { body: { voice }, raw: true });
    if (checking !== mine || state !== 'idle') return; // ребёнок уже отвечает
    await play(sound, wrong, (speech) => pets.say({ ...speech, mood }), spoken);
  } catch (e) { console.warn(e); } // текст на экране уже есть
}

let prize; // награда за проверку: о ней говорим в конце
/** Ответ на вопрос проверки: дальше следующий вопрос, история или домой. */
async function checked(r, asked, mine, answered) {
  if (!r.text) { // ничего не разобрали
    bubble.textContent = T.unclear;
    return setState('idle', 'confused');
  }
  const was = me.lessons;
  if (r.lessons) me.lessons = r.lessons;
  count(r);
  prize = trophySince(was) ?? prize;
  const sound = await api('voice', { body: { voice: r.voice }, raw: true }).catch(() => null);
  if (mine !== turn || state !== 'think') return;
  answered();
  if (r.heard) showHeard(r.heard);
  bubble.textContent = r.text;
  setState('talk', r.mood);
  await speak(sound, r.text, r.mood);
  if (mine !== turn || state !== 'talk') return;
  pets.hush();
  const { stage, q } = asked;
  setState('idle', r.mood);
  // Приговора ещё нет: вдруг ребёнка не так расслышали. Можно и просто сказать заново в микрофон.
  if (r.held) return chips([[T.check.sure, () => send({ held: r.held, sure: true })], [T.check.guessed, () => send({ held: r.held, sure: false })], [T.check.redo, () => askCheck(stage, q)]]);
  if (r.stop) return chips([[T.lesson.home, openHome, true]]);
  if (stage === 'before') return chips([[T.check.toStory, () => { checking = null; openStory(); }, true], ...(r.heard ? [[T.check.redo, () => askCheck(stage, q)]] : [])]);
  if (!r.next) return chips([[T.lesson.together, () => openStory(q), true], [T.lesson.later, openHome]]);
  if (!row().checks[stage][q + 1].ok) return chips([[T.lesson.next, () => nextCheck(stage), true]]); // верный ответ надо успеть прочитать
  nextCheck(stage);
}

function nextCheck(stage) {
  if (openCheck(row(), LESSONS[LESSON], stage) >= 0) return askCheck(stage);
  checking = null;
  bubble.textContent = T.check.done;
  setState('idle', 'joy');
  if (stage === 'mix') note(T.lesson[step() === 'exam' ? 'coveredNow' : 'covered']);
  else if (prize) note(T.prize(nameOf(prize.split('/')[0], thing(prize))));
  prize = undefined;
  chips([stage === 'mix' && step() === 'exam' ? [T.lesson.toExam, openExam, true] : [T.lesson.home, openHome, true]]);
}

// ---------- итог для взрослого ----------
const el = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

function openReport() {
  seen('report');
  const R = A.report, confidence = (e) => ({ true: R.sure, false: R.guess })[e.sure], quote = (e) => (e?.text ? Object.assign(el('q', e.text), { lang: e.lang ?? lang }) : R.noWords); // кавычки по языку ставит браузер
  $('#report .ai').textContent = R.intro;
  const cards = Object.entries(LESSONS).filter(([id]) => me.lessons[id]).map(([id, lesson]) => {
    const { title, questions, talk } = lesson[adult], r = me.lessons[id], card = document.createElement('section');
    card.append(el('h2', title));
    const list = (name, rows) => {
      const dl = document.createElement('dl');
      for (const [q, words, mark, cls] of rows) {
        const dd = el('dd', '');
        dd.append(words);
        dl.append(el('dt', q), dd, ...(mark ? [el('dd', mark, 'mark ' + cls)] : []));
      }
      card.append(el('h3', name), dl);
    };
    const { before, ...checks } = r.checks;
    if (before) list(R.before, Object.entries(before).map(([n, e]) => [questions[n - 1], quote(e), confidence(e), '']));
    list(R.after, questions.map((q, i) => [q, r.notes[i + 1] ? quote(r.notes[i + 1]) : R.none]));
    for (const [stage, days] of r.passed_at ? [['d3', 3], ['d14', 14]] : []) {
      if (checks[stage]) {
        list(R[stage], Object.entries(checks[stage]).map(([n, e]) => {
          const [mark, cls] = !e.ok ? [R.no, ''] : e.hint ? [R.hint, 'hint'] : [R.self, 'self'];
          return [questions[n - 1] ?? `${R.fresh}: ${talk}`, quote(e), [mark, confidence(e)].filter(Boolean).join(', '), cls];
        }));
      } else {
        const on = new Date(r.passed_at);
        on.setDate(on.getDate() + days);
        if (on > new Date()) card.append(el('h3', R[stage]), el('p', R.on(on.toLocaleDateString(adult, { day: 'numeric', month: 'long' }))));
      }
    }
    if (!r.passed_at) card.append(el('p', R.exam));
    if (!checks.d14?.[questions.length + 1]) card.append(el('h3', R.talk), el('p', talk));
    return card;
  });
  $('#report-lessons').replaceChildren(...(cards.length ? cards : [el('p', R.empty)]));
  show('report');
  $('#report').scrollTop = 0;
  $('#report h1').focus();
}
$('#open-report').onclick = () => {
  notebook.close();
  leaveTalk();
  openReport();
};
$('#report .main').onclick = openHome;

// ---------- наряды ----------
let tab = 'coat';
$('#open-closet').onclick = () => {
  if (busy()) return;
  $('#home').hidden = true;
  $('#closet').hidden = false;
  drawCloset();
  closeUp(false);
  inset($('#closet'));
};
$('#closet .main').onclick = () => {
  closeCloset();
  $('#home').hidden = false;
  closeUp(state !== 'idle'); // ответ может ещё звучать
};

function closeCloset() {
  closePlay();
  $('#closet').hidden = true;
  pets?.setSticking(false);
}

/** Наклейки ставят пальцем: под питомцем кнопки, а сам он стоит смирно. */
let bar;
const byHand = () => tab === 'stickers';
function drawStick(chosen) {
  const count = me.look.stickers?.length ?? 0;
  bar?.show(count, chosen);
  if (byHand()) for (const b of $('.items').children) b.disabled = count >= CATALOG.maxStickers;
}

function drawCloset() {
  $('.tabs').replaceChildren(Object.assign(document.createElement('button'), { textContent: T.ui.pet, onclick: changePet }), ...PARTS.map((id) => {
    const b = Object.assign(document.createElement('button'), { textContent: T.tabs[shownAs(id, me.pet)], ariaPressed: id === tab });
    b.onclick = () => { tab = id; drawCloset(); };
    return b;
  }));
  const worn = byHand() ? [] : [me.look[tab] ?? { coat: 'original', scene: 'sky' }[tab] ?? []].flat();
  $('.items').replaceChildren(...CATALOG[shownAs(tab, me.pet)].map((o) => {
    const lock = worn.includes(o.id) ? null : lockOf(tab, o.id, me); // надетое можно снять
    const b = Object.assign(document.createElement('button'), { ariaPressed: worn.includes(o.id), disabled: !!lock });
    b.innerHTML = `<i>${o.icon ?? ''}</i><span></span>`;
    if (o.swatch) $('i', b).style.background = o.swatch;
    $('span', b).textContent = lock ? T.locks[lock] : nameOf(tab, o);
    b.onclick = () => (byHand() ? pets.stick('add', o.id) : wear(o.id, worn));
    if (byHand()) b.removeAttribute('aria-pressed');
    return b;
  }));
  $('#closet .stick')?.remove();
  bar = null;
  if (byHand()) {
    bar = stickBar(T.stick, (...a) => pets.stick(...a));
    $('#closet').prepend(bar.node);
    drawStick(false);
  }
  pets.setSticking(byHand());
  inset($('#closet'));
}

/** К выбору питомца. Наряд остаётся: он хранится отдельно от питомца. */
function changePet() {
  closeCloset();
  leaveTalk();
  openChoose();
}

let saving = Promise.resolve();
function wear(id, worn) {
  const on = worn.includes(id);
  const value = tab === 'coat' || tab === 'scene' ? id
    : on ? null : id;
  me.look = { ...me.look, [tab]: value };
  pets.setOutfit(me.look);
  theme(true);
  drawCloset();
  saveLook();
}
function saveLook() {
  const look = me.look;
  // По очереди, чтобы быстрые нажатия не сохранились в обратном порядке.
  saving = saving.then(() => api('me', { method: 'PATCH', body: { look } })).catch((e) => {
    console.warn(e);
    bubble.textContent = T.noSave;
  });
}

// ---------- игры ----------
const TOYS = { balloon: '<svg viewBox="0 0 100 100"><path d="M50 76Q44 86 52 98" fill="none" stroke="#8a94a3" stroke-width="3"/><path d="M50 74C10 58 12 6 50 6S90 58 50 74Z" fill="#5fa8ff"/><path d="M50 72l7 9H43Z" fill="#2f76d6"/><ellipse cx="35" cy="28" rx="6" ry="11" fill="#fff" opacity=".85" transform="rotate(25 35 28)"/></svg>', ball: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#ff7a6b"/><path d="M12 42Q50 72 88 42" fill="none" stroke="#fffaf0" stroke-width="9"/><ellipse cx="36" cy="30" rx="9" ry="6" fill="#fff" opacity=".85" transform="rotate(-35 36 30)"/></svg>', bubbles: '<svg viewBox="0 0 100 100"><circle cx="40" cy="58" r="30" fill="#bfeaff"/><circle cx="40" cy="58" r="23" fill="#e6f8ff"/><circle cx="76" cy="30" r="17" fill="#ffd0f2"/><circle cx="76" cy="30" r="12" fill="#fff0fb"/><circle cx="30" cy="47" r="6" fill="#fff"/><circle cx="71" cy="24" r="4" fill="#fff"/></svg>' };
const games = createGames($('#toys'), { crown: () => pets?.crown(), low: () => $('#play').offsetTop, gaze: (x, y) => pets.gaze(x, y), reach: (x, y) => pets.reach(x, y), swat: () => pets.swat(), bump: () => pets.bump(), fetch: (on) => pets.fetch(on), sfx, onTired() { $('#play .hint').textContent = T.play.tired; } });
function playWith(kind) {
  games.start(kind);
  for (const b of $('.toys').children) b.ariaPressed = b.dataset.toy === kind;
  $('#play .hint').textContent = T.play[kind];
}
function openPlay() {
  unlock();
  leaveTalk();
  $('#home').hidden = true;
  $('#play').hidden = false;
  $('.toys').replaceChildren(...Object.entries(TOYS).filter(([id]) => id !== 'ball' || pets.fetches).map(([id, icon]) => {
    const b = Object.assign(document.createElement('button'), { innerHTML: icon + '<span></span>', onclick: () => playWith(id) });
    b.dataset.toy = id;
    $('span', b).textContent = T.play.toys[id];
    return b;
  }));
  closeUp(false);
  pets.setMood('calm');
  pets.center();
  playWith(pets.fetches ? 'ball' : 'balloon');
  inset($('#play'));
}
function closePlay() {
  $('#play').hidden = true;
  games.stop();
}
$('#play .main').onclick = () => {
  closePlay();
  $('#home').hidden = false;
  inset($('.controls'));
};

// ---------- тетрадь ----------
const notebook = $('#notebook');
$('#open-notebook').onclick = () => {
  if (busy()) return; // иначе из тетради можно уйти, а микрофон останется включён
  $('h2', notebook).textContent = T.notebook(me.name);
  // Пока урок не сдан, рядом с записями видны вопросы без ответа. После экзамена ответы становятся обычными мыслями.
  const lesson = row() && !row().passed_at ? story().questions.map((q, i) => [row().notes[i + 1]?.text ?? q, !row().notes[i + 1]]) : [];
  const items = [...lesson, ...me.facts.map((f) => [f.text])];
  $('ul', notebook).replaceChildren(...(items.length ? items : [[T.empty]]).map(([t, open]) => Object.assign(document.createElement('li'), { textContent: t, className: open ? 'gap' : '' })));
  $('#delete').textContent = A.delete;
  $('#notebook details').open = false;
  askGate();
  notebook.showModal();
};
/** Раздел взрослого открывается примером, который ребёнок в уме не решит. Каждый раз новый. */
let sum;
function askGate(again = false) {
  const a = 13 + Math.floor(Math.random() * 7), b = 6 + Math.floor(Math.random() * 4);
  sum = a * b;
  $('#gate span').textContent = A.gate(a, b);
  $('#gate input').value = '';
  $('#gate p').textContent = A.gateNo;
  $('#gate p').hidden = !again;
  $('#gate').hidden = false;
  $('#grown').hidden = true;
}
$('#gate').onsubmit = (e) => {
  e.preventDefault();
  if (+$('#gate input').value !== sum) {
    askGate(true);
    return $('#gate input').focus();
  }
  $('#gate').hidden = true;
  $('#grown').hidden = false;
  $('#open-report').focus();
};
$('header button', notebook).onclick = () => notebook.close();
$('#settings').onclick = () => {
  notebook.close();
  leaveTalk();
  const f = $('#consent form');
  f.age.value = me.age;
  f.mic.checked = me.mic;
  f.remind.checked = me.remind;
  $('#plan').hidden = !me.remind;
  for (const b of document.querySelectorAll('[name=plan]')) b.checked = me.plan.includes(+b.value);
  openConsent(true);
};
$('#delete').onclick = async (e) => {
  if (e.target.textContent === A.delete) {
    e.target.textContent = A.deleteSure;
    return;
  }
  try {
    await api('me', { method: 'DELETE' });
    localStorage.clear();
    // Перезагрузка в Telegram сразу создала бы запись заново, поэтому закрываемся.
    if (tg) tg.close();
    else location.replace('/');
  } catch (err) {
    e.target.textContent = err.message;
  }
};

start();
