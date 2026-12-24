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
-- notes: { "номер вопроса": { "text": словами ребёнка, "ok": true, если верно на экзамене } }
create table if not exists lessons (
  user_id uuid not null references users (id) on delete cascade,
  lesson text not null,
  notes jsonb not null default '{}',
  started_at timestamptz not null default now(),
  tried_at timestamptz,
  passed_at timestamptz,
  primary key (user_id, lesson)
);
