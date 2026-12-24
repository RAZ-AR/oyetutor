import { CATALOG, createPets, STICKERS } from './pets.js';
import { INTRO } from './intro.js';
import { LANGS, pickLang } from './lang.js';
import { canRecord, play, record, stopPlaying, unlock } from './audio.js';

const $ = (s, root = document) => root.querySelector(s);
const PARTS = ['coat', 'scene', 'head', 'neck', 'face', 'stickers'];
const MAX_RECORD_MS = 60000;
const PAGE = '#e3e3e3'; // как в app.css
// Верх каждого фона, чтобы шапка Telegram и полоска телефона его продолжали. На тёмных текст белый.
const SCENE_TOP = { sky: '#69c6ec', studio: '#284e5f', snow: '#6d91b0', meadow: '#8db6d8', sunset: '#8b5e8d', night: '#0c1543', party: '#c57897' };
const DARK = ['studio', 'sunset', 'night'];

let token, me, pets, tg;
let lang, T; // язык и его тексты из lang/*.js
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
    throw new Error(T.errors.offline);
  }
  if (opts.raw && res.ok) return res.arrayBuffer();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(T.errors[data.error] ?? T.errors.broken), { status: res.status });
  return data;
}

// ---------- язык ----------
async function setLang(id) {
  T = (await import(`./lang/${id}.js`)).default;
  lang = document.documentElement.lang = id;
  for (const [attr, set] of [['t', (e, v) => { e.textContent = v; }], ['label', (e, v) => e.setAttribute('aria-label', v)], ['hint', (e, v) => { e.placeholder = v; }]]) {
    for (const e of document.querySelectorAll(`[data-${attr}]`)) set(e, T.ui[e.dataset[attr]]);
  }
  for (const s of document.querySelectorAll('.lang select')) s.value = id;
}
for (const s of document.querySelectorAll('.lang select')) {
  s.append(...Object.entries(LANGS).map(([id, name]) => new Option(name, id)));
  s.onchange = async () => {
    try {
      await setLang(s.value);
      localStorage.lang = lang;
      history = []; // продолжать прежний разговор на другом языке странно
    } catch (e) {
      console.warn(e); // нет интернета: остаёмся на прежнем языке
      s.value = lang;
    }
  };
}
/** Название вещи, цвета или питомца. Русские названия лежат в самом каталоге. */
const nameOf = (part, o) => T.names?.[part][o.id] ?? o.name;

// ---------- экраны ----------
const screens = ['loading', 'error', 'login', 'consent', 'intro', 'choose', 'home'];
function show(id) {
  for (const s of screens) $('#' + s).hidden = s !== id;
  const sky = id === 'choose' || id === 'home';
  $('#pet').hidden = !sky;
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
  if (!me.consent) return show('consent');
  if (!me.pet) return openIntro();
  openHome();
}

/** Питомец один на всё приложение, создаётся при первой надобности. */
function prepare(opts) {
  pets ??= createPets($('#pet'), {
    onBusy(k) {
      $('#coming').hidden = k === null;
      steps($('#coming .paws'), k ?? 0);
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
  const text = $('#closet').hidden ? $(panel.closest('#choose') ? '#choose .bubble' : '.talk') : null;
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
      me = await api('me', { method: 'PATCH', body: send(new FormData(form)) });
      then();
    } catch (err) {
      btn.before(Object.assign(document.createElement('p'), { className: 'form-error', role: 'alert', textContent: err.message }));
    }
    btn.disabled = false;
  };
}

onSubmit($('#consent form'), (f) => ({ consent: true, age: f.get('age'), mic: f.has('mic') }), () => (me.pet ? openChoose() : openIntro()));

/** Дорожка следов. Закрашенных столько, сколько уже пройдено (0…1). */
const PAWS = 6;
for (const p of document.querySelectorAll('.paws')) p.innerHTML = `<svg viewBox="0 0 100 100"><path d="${STICKERS.paw[0][0]}"/></svg>`.repeat(PAWS);
function steps(paws, k) {
  [...paws.children].forEach((p, i) => p.classList.toggle('on', i < 1 + k * (PAWS - 1)));
}

/** Знакомство с ребёнком: пока он отвечает, питомцы успевают загрузиться. Вопросы звучат: младшие ещё не читают. */
async function openIntro() {
  show('intro');
  prepare({ pet: 'puff', outfit: me.look });
  pets.preload();
  for (const [i, q] of INTRO.entries()) {
    steps($('#intro .paws'), i / INTRO.length);
    const pick = await ask(q);
    if (pick.wear) me.look = { ...me.look, head: pick.wear };
    steps($('#intro .paws'), (i + 1) / INTRO.length);
    await Promise.all([tell(T.intro[pick.id][1], pick.id), new Promise((ok) => setTimeout(ok, 1600))]);
  }
  if (me.look.head) saveLook();
  openChoose();
}

function ask(q) {
  const answers = $('#intro .answers');
  answers.classList.toggle('things', q.answers.some((a) => a.wear));
  tell(T.intro[q.id], q.id);
  return new Promise((ok) => {
    answers.replaceChildren(...q.answers.map((a) => {
      const b = Object.assign(document.createElement('button'), { className: a.wear ? '' : 'main' });
      if (a.wear) b.innerHTML = CATALOG.head.find((o) => o.id === a.wear).icon;
      b.append(T.intro[a.id][0]);
      b.onclick = () => { unlock(); answers.replaceChildren(); ok(a); };
      return b;
    }));
  });
}

/** Показывает и произносит. Без звука остаётся текст. */
async function tell(text, id) {
  stopPlaying();
  const h = $('#intro h1');
  h.textContent = text;
  h.focus();
  try {
    const res = await fetch(`/intro/${lang}/${id}.mp3`);
    if (res.ok && h.textContent === text) await play(await res.arrayBuffer(), text, () => {}, lang);
  } catch (e) { console.warn(e); }
}

let chosen;
onSubmit($('#choose form'), (f) => ({ pet: chosen, name: f.get('name') }), openHome);

function pick(id) {
  chosen = id;
  for (const b of $('.pets').children) b.setAttribute('aria-checked', b.dataset.pet === id);
  stage({ pet: id, outfit: me.look }, $('#choose .panel'));
  pets.setMood('joy');
}

function openChoose() {
  $('.pets').replaceChildren(...CATALOG.pets.map((o) => {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    b.setAttribute('role', 'radio');
    b.append(Object.assign(document.createElement('img'), { src: o.image, alt: '' }), nameOf('pets', o));
    b.onclick = () => pick(o.id);
    b.dataset.pet = o.id;
    return b;
  }));
  show('choose');
  $('#choose [name=name]').value = me.name ?? T.defaultName;
  pick(me.pet ?? 'puff');
}

// ---------- дом и разговор ----------
const bubble = $('#bubble'), mic = $('#mic'), typeForm = $('#type');
let state = 'idle', recorder, timer, retry;

function setState(s, mood) {
  state = s;
  if (s !== 'idle') $('#topics').hidden = true;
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

/** Темы на выбор: есть чем заняться, пока питомец бежит, и с чего начать, когда он прибежал. */
function offerTopics() {
  const some = T.topics.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, t]) => t);
  $('#topics').replaceChildren(...some.map(([name, question]) => {
    const b = Object.assign(document.createElement('button'), { textContent: name });
    b.onclick = () => {
      bubble.textContent = question;
      history = [{ role: 'user', content: T.tellAbout(name) }, { role: 'assistant', content: question }];
      $('#topics').hidden = true;
      pets.setMood('listen');
      closeUp(true);
      (me.mic ? mic : $('input', typeForm)).focus();
      if (!me.mic) toggleTyping(true);
    };
    return b;
  }));
  $('#topics').hidden = false;
}

function openHome() {
  show('home');
  $('#home h1').textContent = me.name;
  bubble.textContent = T.greet(me.facts.length);
  retry = null;
  offerTopics();
  stage({ pet: me.pet, outfit: me.look }, $('.controls'));
  setState('idle');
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
  try {
    if (!canRecord()) throw new Error('no recorder');
    mic.disabled = true;
    closeUp(true); // не ждём, пока включится микрофон
    recorder = await record((v) => mic.style.setProperty('--level', v));
  } catch (e) {
    console.warn(e);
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
  if (!text || state === 'think' || state === 'listen') return;
  unlock();
  stopPlaying();
  pets.hush();
  input.value = '';
  input.blur();
  send({ text });
};

let turn = 0;
async function send(message) {
  const mine = ++turn;
  retry = null;
  $('#learned').hidden = true;
  if (message.text) showHeard(message.text);
  bubble.textContent = T.thinking;
  setState('think');
  let r;
  try {
    r = await api('talk', { body: { ...message, history, lang } });
  } catch (e) {
    if (e.status !== 429) retry = message; // сказанное не теряется
    bubble.textContent = e.message;
    return setState('idle', 'confused');
  }
  if (!r.heard) {
    bubble.textContent = T.unclear;
    return setState('idle', 'confused');
  }
  history = [...history, { role: 'user', content: r.heard }, { role: 'assistant', content: r.text }].slice(-8);
  const before = me.facts.length;
  me.facts = r.facts;
  // Ответ показываем вместе с голосом. Если озвучка не удалась, остаётся текст.
  const sound = await api('voice', { body: { voice: r.voice }, raw: true }).catch(() => null);
  if (mine !== turn || state !== 'think') return;
  showHeard(r.heard);
  bubble.textContent = r.text;
  const prize = PARTS.flatMap((part) => CATALOG[part].map((o) => ({ part, ...o }))).find((o) => o.reward > before && o.reward <= me.facts.length);
  if (r.learned) {
    $('#learned').textContent = prize ? T.prize(nameOf(prize.part, prize)) : T.learned;
    $('#learned').hidden = false;
  }
  setState('talk', r.mood);
  try {
    if (!sound) throw new Error('no sound');
    await play(sound, r.text, (speech) => pets.say({ ...speech, mood: r.mood }), lang);
  } catch {
    await new Promise((ok) => setTimeout(ok, 1200 + r.text.length * 45));
  }
  if (mine !== turn || state !== 'talk') return; // ребёнок уже начал говорить снова
  pets.hush();
  setState('idle', prize ? 'joy' : r.mood);
}

function showHeard(text) {
  $('#heard').textContent = text;
  $('#heard').hidden = false;
}

// ---------- наряды ----------
let tab = 'coat';
$('#open-closet').onclick = () => {
  if (state === 'listen' || state === 'think') return;
  $('#home').hidden = true;
  $('#closet').hidden = false;
  drawCloset();
  closeUp(false);
  inset($('#closet'));
};
$('#closet .main').onclick = () => {
  $('#closet').hidden = true;
  $('#home').hidden = false;
  closeUp(state !== 'idle'); // ответ может ещё звучать
};

function drawCloset() {
  $('.tabs').replaceChildren(...PARTS.map((id) => {
    const b = Object.assign(document.createElement('button'), { textContent: T.tabs[id], ariaPressed: id === tab });
    b.onclick = () => { tab = id; drawCloset(); };
    return b;
  }));
  const worn = [me.look[tab] ?? { coat: 'original', scene: 'sky' }[tab] ?? []].flat();
  $('.items').replaceChildren(...CATALOG[tab].map((o) => {
    const left = (o.reward ?? 0) - me.facts.length;
    const b = Object.assign(document.createElement('button'), { ariaPressed: worn.includes(o.id), disabled: left > 0 });
    b.innerHTML = `<i>${o.icon ?? ''}</i><span></span>`;
    if (o.swatch) $('i', b).style.background = o.swatch;
    $('span', b).textContent = left > 0 ? T.left(left) : nameOf(tab, o);
    b.onclick = () => wear(o.id, worn);
    return b;
  }));
}

let saving = Promise.resolve();
function wear(id, worn) {
  const on = worn.includes(id);
  const value = tab === 'coat' || tab === 'scene' ? id
    : tab === 'stickers' ? (on ? worn.filter((x) => x !== id) : [...worn, id].slice(-3))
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

// ---------- тетрадь ----------
const notebook = $('#notebook');
$('#open-notebook').onclick = () => {
  $('h2', notebook).textContent = T.notebook(me.name);
  const items = me.facts.length ? me.facts.map((f) => f.text) : [T.empty];
  $('ul', notebook).replaceChildren(...items.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('#delete').textContent = T.delete;
  notebook.showModal();
};
$('header button', notebook).onclick = () => notebook.close();
$('#settings').onclick = () => {
  notebook.close();
  const f = $('#consent form');
  f.age.value = me.age;
  f.mic.checked = me.mic;
  show('consent');
};
$('#delete').onclick = async (e) => {
  if (e.target.textContent === T.delete) {
    e.target.textContent = T.deleteSure;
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
