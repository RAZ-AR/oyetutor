import { CATALOG, createPets } from './pets.js';
import { canRecord, play, record, stopPlaying, unlock } from './audio.js';

const $ = (s, root = document) => root.querySelector(s);
const TABS = { coat: 'Цвет', head: 'На голову', neck: 'На шею', face: 'На мордочку', stickers: 'Стикеры' };
const MAX_RECORD_MS = 60000;
const SKY = '#25caf7', PAGE = '#e3e3e3'; // те же, что в app.css

let token, me, pets, tg;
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
    throw new Error('Я тебя не слышу. Кажется, пропал интернет');
  }
  if (opts.raw && res.ok) return res.arrayBuffer();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Что-то сломалось. Попробуем ещё раз?'), { status: res.status });
  return data;
}

// ---------- экраны ----------
const screens = ['loading', 'error', 'login', 'consent', 'choose', 'home'];
function show(id) {
  for (const s of screens) $('#' + s).hidden = s !== id;
  const sky = id === 'choose' || id === 'home';
  $('#pet').hidden = !sky;
  $('[name=theme-color]').content = sky ? SKY : PAGE;
  if (tg?.isVersionAtLeast('6.9')) tg.setHeaderColor(sky ? SKY : PAGE);
}

function fail(message) {
  $('#error p').textContent = message;
  show('error');
}
$('#error button').onclick = () => location.replace('/');

function next() {
  if (!me.consent) return show('consent');
  if (!me.pet) return openChoose();
  openHome();
}

/** Питомец один на всё приложение, создаётся при первом показе. */
function stage(opts, panel) {
  if (!pets) {
    pets = createPets($('#pet'), { ...opts, background: SKY, onError: () => fail('Этому телефону не хватает 3D-графики. Попробуйте обновить браузер или Telegram.') });
  }
  pets.setPet(opts.pet);
  pets.setOutfit(opts.outfit);
  pets.setRoam(opts.roam);
  inset(panel);
}

/** Сколько снизу занято кнопками: там питомец не ходит, а небо тает в серый. */
function inset(panel) {
  pets.setInsets({ top: near ? $('.talk').getBoundingClientRect().bottom : 0, bottom: panel.offsetHeight + 32 });
  $('#pet').style.setProperty('--panel', panel.offsetHeight + 'px');
}

/** Крупный план, как в видеозвонке: видны голова и часть туловища. */
let near = false, leave;
function closeUp(on) {
  clearTimeout(leave);
  near = on;
  pets.setClose(on);
  pets.setRoam(!on);
  inset($('.controls'));
}
// Длинный ответ сверху или снизу не должен закрывать лицо.
const watch = new ResizeObserver(() => near && inset($('.controls')));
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
    fail(e.message ?? 'Не получилось открыть Telegram. Попробуем ещё раз?');
  }
}

// ---------- согласие и выбор питомца ----------
/** Отправка формы: кнопка ждёт ответа, ошибка видна рядом с ней. */
function onSubmit(form, send, then) {
  form.onsubmit = async (e) => {
    e.preventDefault();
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

onSubmit($('#consent form'), (f) => ({ consent: true, age: f.get('age'), mic: f.has('mic') }), openChoose);

let chosen;
onSubmit($('#choose form'), (f) => ({ pet: chosen, name: f.get('name') }), openHome);

$('.pets').append(...CATALOG.pets.map(({ id, name, swatch }) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', role: 'radio', ariaLabel: name });
  b.append(document.createElement('i'));
  b.firstChild.style.background = swatch;
  b.onclick = () => pick(id);
  b.dataset.pet = id;
  return b;
}));

function pick(id) {
  chosen = id;
  for (const b of $('.pets').children) b.setAttribute('aria-checked', b.dataset.pet === id);
  stage({ pet: id, outfit: me.look, roam: false }, $('#choose .panel'));
  pets.setMood('joy');
}

function openChoose() {
  show('choose');
  if (me.name) $('#choose [name=name]').value = me.name;
  pick(me.pet ?? 'puff');
}

// ---------- дом и разговор ----------
const bubble = $('#bubble'), mic = $('#mic'), typeForm = $('#type');
let state = 'idle', recorder, timer, retry;

function setState(s, mood) {
  state = s;
  const text = { idle: retry ? 'Повторить' : 'Рассказать', listen: 'Готово', think: 'Думает…', talk: 'Рассказать' }[s];
  $('span', mic).textContent = me.mic || retry || s === 'think' ? text : 'Написать';
  mic.classList.toggle('on', s === 'listen');
  mic.disabled = s === 'think';
  $('button', typeForm).disabled = s === 'think' || s === 'listen';
  $('#keyboard').hidden = !me.mic;
  pets.setMood(mood ?? { idle: 'calm', listen: 'listen', think: 'think', talk: 'talk' }[s]);
  if (s !== 'idle') closeUp(true);
  else if (near) { // разговор обычно продолжается, поэтому питомец отходит не сразу
    clearTimeout(leave);
    leave = setTimeout(closeUp, 12000, false);
  }
}

const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);

function openHome() {
  show('home');
  $('#home h1').textContent = me.name;
  bubble.textContent = me.facts.length
    ? `Привет! В моей тетради уже ${me.facts.length} ${plural(me.facts.length, 'мысль', 'мысли', 'мыслей')}. Чему научишь сегодня?`
    : 'Привет! Я пока ничего не знаю. Расскажи, что ты сегодня узнал или узнала?';
  retry = null;
  stage({ pet: me.pet, outfit: me.look, roam: true }, $('.controls'));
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
    bubble.textContent = 'Микрофон не включился. Напиши мне, я прочитаю!';
    return toggleTyping(true);
  }
  $('#learned').hidden = $('#heard').hidden = true;
  bubble.textContent = 'Слушаю тебя…';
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
  bubble.textContent = 'Ничего не слышно. Нажми и расскажи ещё раз';
}

typeForm.onsubmit = (e) => {
  e.preventDefault();
  const input = $('input', typeForm), text = input.value.trim();
  if (!text || state === 'think' || state === 'listen') return;
  unlock();
  stopPlaying();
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
  bubble.textContent = 'Хм-м… дай подумать';
  setState('think');
  let r;
  try {
    r = await api('talk', { body: { ...message, history } });
  } catch (e) {
    if (e.status !== 429) retry = message; // сказанное не теряется
    bubble.textContent = e.message;
    return setState('idle', 'confused');
  }
  if (!r.heard) {
    bubble.textContent = 'Не получилось разобрать. Скажешь ещё раз?';
    return setState('idle', 'confused');
  }
  history = [...history, { role: 'user', content: r.heard }, { role: 'assistant', content: r.text }].slice(-8);
  const before = me.facts.length;
  me.facts = r.facts;
  // Ответ показываем вместе с голосом. Если озвучка не удалась, остаётся текст.
  const sound = await api('voice', { body: { voice: r.voice }, raw: true }).catch(() => null);
  showHeard(r.heard);
  bubble.textContent = r.text;
  const prize = Object.keys(TABS).flatMap((k) => CATALOG[k]).find((o) => o.reward > before && o.reward <= me.facts.length);
  if (r.learned) {
    $('#learned').textContent = prize ? `Сюрприз! В нарядах новая вещь: ${prize.name.toLowerCase()}` : 'Записано в тетрадь';
    $('#learned').hidden = false;
  }
  setState('talk');
  try {
    if (!sound) throw new Error('no sound');
    await play(sound, (v) => pets.setLevel(v));
  } catch {
    await new Promise((ok) => setTimeout(ok, 1200 + r.text.length * 45));
  }
  if (mine !== turn || state !== 'talk') return; // ребёнок уже начал говорить снова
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
  pets.setRoam(false);
  inset($('#closet'));
};
$('#closet .main').onclick = () => {
  $('#closet').hidden = true;
  $('#home').hidden = false;
  closeUp(state !== 'idle'); // ответ может ещё звучать
};

function drawCloset() {
  $('.tabs').replaceChildren(...Object.entries(TABS).map(([id, name]) => {
    const b = Object.assign(document.createElement('button'), { textContent: name, ariaPressed: id === tab });
    b.onclick = () => { tab = id; drawCloset(); };
    return b;
  }));
  const worn = [me.look[tab] ?? (tab === 'coat' ? 'original' : [])].flat();
  $('.items').replaceChildren(...CATALOG[tab].map((o) => {
    const left = (o.reward ?? 0) - me.facts.length;
    const b = Object.assign(document.createElement('button'), { ariaPressed: worn.includes(o.id), disabled: left > 0 });
    b.innerHTML = `<i>${o.icon ?? ''}</i><span></span>`;
    if (o.swatch) $('i', b).style.background = o.swatch;
    $('span', b).textContent = left > 0 ? `Ещё ${left} ${plural(left, 'мысль', 'мысли', 'мыслей')}` : o.name;
    b.onclick = () => wear(o.id, worn);
    return b;
  }));
}

let saving = Promise.resolve();
function wear(id, worn) {
  const on = worn.includes(id);
  const value = tab === 'coat' ? id
    : tab === 'stickers' ? (on ? worn.filter((x) => x !== id) : [...worn, id].slice(-3))
      : on ? null : id;
  me.look = { ...me.look, [tab]: value };
  pets.setOutfit(me.look);
  drawCloset();
  const look = me.look;
  // По очереди, чтобы быстрые нажатия не сохранились в обратном порядке.
  saving = saving.then(() => api('me', { method: 'PATCH', body: { look } })).catch((e) => {
    console.warn(e);
    bubble.textContent = 'Наряд не сохранился. Надень его ещё раз';
  });
}

// ---------- тетрадь ----------
const notebook = $('#notebook');
$('#open-notebook').onclick = () => {
  $('h2', notebook).textContent = `Тетрадь: ${me.name}`;
  const items = me.facts.length ? me.facts.map((f) => f.text) : ['Здесь появятся мысли, которые ты объяснишь'];
  $('ul', notebook).replaceChildren(...items.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('#delete').textContent = 'Удалить всё';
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
  if (e.target.textContent === 'Удалить всё') {
    e.target.textContent = 'Точно удалить навсегда?';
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
