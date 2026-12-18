-- ¡Oye Tutor! — первая схема: пользователи, семья, согласие родителя, отчёты проверки микрофона.
-- Доступ к таблицам только с сервера (Vercel API, service_role). RLS включён без политик:
-- клиентский ключ Supabase не видит ничего. shortcut: RLS-политики под прямой доступ клиента — когда он понадобится.

create extension if not exists pgcrypto;

create table users (
  id           uuid primary key default gen_random_uuid(),
  telegram_id  bigint unique,                 -- null у ребёнка без Telegram (вход по семейной ссылке)
  role         text not null check (role in ('parent', 'child')),
  display_name text,
  created_at   timestamptz not null default now()
);

create table families (
  id          uuid primary key default gen_random_uuid(),
  created_by  uuid not null references users(id),
  invite_code text not null unique,           -- семейная ссылка для ребёнка
  created_at  timestamptz not null default now()
);

create table family_members (
  family_id uuid not null references families(id) on delete cascade,
  user_id   uuid not null references users(id) on delete cascade,
  role      text not null check (role in ('parent', 'child')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create unique index family_members_one_family_per_user on family_members(user_id);

-- Согласие родителя. Не обновляется: каждое изменение — новая строка (журнал для аудита).
create table parent_consents (
  id               uuid primary key default gen_random_uuid(),
  family_id        uuid not null references families(id) on delete cascade,
  parent_id        uuid not null references users(id),
  consent_version  text not null,             -- версия текста согласия (src/consent.ts)
  child_name       text not null,
  child_birth_year int  not null check (child_birth_year between 2000 and 2030),
  decisions        jsonb not null,            -- { screen_time: true, voice: true, ... }
  granted_at       timestamptz not null default now(),
  revoked_at       timestamptz
);
create index parent_consents_family on parent_consents(family_id, granted_at desc);

-- Риск №1 плана: работает ли микрофон в Mini App на разных устройствах.
create table mic_reports (
  id          bigserial primary key,
  created_at  timestamptz not null default now(),
  telegram_id bigint,
  platform    text,
  tg_version  text,
  user_agent  text,
  result      jsonb not null
);

alter table users           enable row level security;
alter table families        enable row level security;
alter table family_members  enable row level security;
alter table parent_consents enable row level security;
alter table mic_reports     enable row level security;
