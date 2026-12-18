-- ¡Oye Tutor! — первая схема: пользователи, семья, согласие родителя, отчёты проверки микрофона.
-- База Neon. Клиенты к базе не подключаются: все запросы идут через Vercel API с DATABASE_URL,
-- права проверяет сервер (api/_lib/server.ts).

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

-- Ребёнок входит в семью по коду. Атомарно: блокировка семьи, проверка лимита, членство и роль одной транзакцией.
-- p_user = null — ребёнок без Telegram: аккаунт создаётся здесь же. Возвращает id пользователя.
create function join_family(p_code text, p_user uuid, p_name text, p_max int) returns uuid
language plpgsql as $$
declare
  fam uuid;
  cur uuid;
begin
  select id into fam from families where invite_code = p_code for update;
  if fam is null then raise exception 'invite_not_found'; end if;
  if p_user is not null then
    select family_id into cur from family_members where user_id = p_user;
    if cur = fam then return p_user; end if;
    if cur is not null then raise exception 'other_family'; end if;
  end if;
  if (select count(*) from family_members where family_id = fam and role = 'child') >= p_max then
    raise exception 'family_full';
  end if;
  if p_user is null then
    insert into users (role, display_name) values ('child', p_name) returning id into p_user;
  else
    update users set role = 'child' where id = p_user;
  end if;
  insert into family_members (family_id, user_id, role) values (fam, p_user, 'child');
  return p_user;
end $$;

-- Согласие родителя: при первом согласии создаёт семью и членство родителя, затем пишет запись в журнал. Атомарно.
create function grant_consent(p_parent uuid, p_invite text, p_version text, p_child_name text, p_year int, p_decisions jsonb)
returns void language plpgsql as $$
declare
  fam uuid;
begin
  perform 1 from users where id = p_parent for update;  -- параллельные первые согласия одного родителя идут по очереди
  select family_id into fam from family_members where user_id = p_parent;
  if fam is null then
    insert into families (created_by, invite_code) values (p_parent, p_invite) returning id into fam;
    insert into family_members (family_id, user_id, role) values (fam, p_parent, 'parent');
  end if;
  insert into parent_consents (family_id, parent_id, consent_version, child_name, child_birth_year, decisions)
  values (fam, p_parent, p_version, p_child_name, p_year, p_decisions);
end $$;
