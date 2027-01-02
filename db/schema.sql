-- Имя из Telegram, голос и переписку не храним: только id, настройки питомца и понятые мысли.
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  telegram_id bigint not null unique,
  age text check (age in ('5-7', '7-9', '9-11')),
  mic boolean not null default false,
  consent_at timestamptz,
  pet text,
  pet_name text,
  look jsonb not null default '{}',
  day date,
  used int not null default 0,
  voice uuid,
  created_at timestamptz not null default now()
);
create table if not exists facts (
  id bigint generated always as identity primary key,
  user_id uuid not null references users (id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists facts_user on facts (user_id);
-- notes: { "номер вопроса": { "text": словами ребёнка, "lang": на каком языке, "ok": true, если верно на экзамене } }
create table if not exists lessons (
  user_id uuid not null references users (id) on delete cascade,
  lesson text not null,
  notes jsonb not null default '{}',
  started_at timestamptz not null default now(),
  tried_at timestamptz,
  passed_at timestamptz,
  primary key (user_id, lesson)
);
-- checks: { before|mix|d3|d14: { "номер вопроса": { text, ok, sure: ребёнок уверен или угадывал, hint: true, если вспомнилось только после подсказки, at } } }
-- checks.exam: { try, answers } — итог последней попытки экзамена, чтобы повтор после обрыва связи вернул его же. try — номер попытки с телефона.
-- Номер после последнего вопроса урока — вопрос о новой ситуации (talk в public/lessons.js).
-- reminded: о каком этапе уже напомнили (exam, d3, d14), второй раз об одном не пишем.
alter table lessons add column if not exists checks jsonb not null default '{}';
alter table lessons add column if not exists reminded text;
-- remind: взрослый разрешил напоминания и итоги в Telegram, lang — на каком языке писать.
alter table users add column if not exists remind boolean not null default false;
alter table users add column if not exists lang text;
-- child_lang: на каком языке занимается ребёнок, выбирает взрослый. Пусто — на том же, что lang.
alter table users add column if not exists child_lang text;
-- tz: часовой пояс семьи, wrote_at: когда питомец писал последний раз, чаще раза в день не пишет.
alter table users add column if not exists tz text not null default 'UTC';
alter table users add column if not exists wrote_at timestamptz;
-- Где ребёнок остановился: только название экрана, без слов и голоса. Читает db/funnel.sql.
create table if not exists events (
  user_id uuid not null references users (id) on delete cascade,
  name text not null,
  lesson text,
  created_at timestamptz not null default now()
);
create index if not exists events_user on events (user_id);
-- ms: сколько ребёнок ждал ответа питомца, только у reply.
alter table events add column if not exists ms integer;
-- pet_at: когда ребёнок последний раз сменил питомца, чаще раза в месяц нельзя. pet_free: для этой семьи ограничения нет, ставится только вручную в базе.
alter table users add column if not exists pet_at timestamptz;
alter table users add column if not exists pet_free boolean not null default false;
-- Занятия: в день засчитывается одно, day — по часам семьи. kind: lesson, exam, d3, d14 или talk (рассказ о своём).
create table if not exists sessions (
  user_id uuid not null references users (id) on delete cascade,
  day date not null,
  kind text not null,
  primary key (user_id, day)
);
-- plan: дни, в которые питомец пишет, 1 — понедельник.
alter table users add column if not exists plan jsonb not null default '[2, 5]';
-- gifts: какие закрытые вещи получены. У тех, кто пришёл до наград, всё открытое остаётся открытым: столбец добавляется со всем списком, новые начинают с пустого.
alter table users add column if not exists gifts jsonb not null default '["head/wizard", "neck/cape", "scene/night", "face/goggles", "head/headphones", "neck/camera", "scene/snow", "face/pixel", "head/pirate", "neck/scarf", "face/mask", "scene/party", "head/detective", "neck/amulet", "face/aviator", "head/adventurer", "scene/sunset", "face/visor", "neck/chain", "head/bucket", "face/cinema3d", "face/monocle", "neck/medal", "head/crown", "head/cap"]';
alter table users alter column gifts set default '[]';
