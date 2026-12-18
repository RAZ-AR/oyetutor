# ¡Oye Tutor!

Один веб-билд Expo (`src/app`) работает и как **Telegram Mini App**, и как **PWA**. API — функции Vercel (`api/`), данные — Supabase (`supabase/migrations`).

## Вход
- **Mini App:** клиент отправляет `Telegram.WebApp.initData` в `POST /api/auth/telegram-webapp`, сервер проверяет подпись HMAC токеном бота и выдаёт сессию (JWT, 30 дней).
- **PWA / браузер:** «Log In With Telegram» (OpenID Connect + PKCE): `oauth.telegram.org/auth` → `/auth/callback` → `POST /api/auth/telegram-oidc`, сервер проверяет `id_token` по JWKS Telegram.
- **Ребёнок без Telegram:** семейная ссылка `/join?code=…` от родителя. В Telegram — `t.me/<бот>?startapp=join_<код>`.

## Родитель и согласие
Первый вход через Telegram — родитель. Он заполняет `/consent`: имя и год рождения ребёнка, переключатели «по каким вопросам решаю я» (`src/consent.ts`) и подтверждение. Каждое изменение — новая строка в `parent_consents` (журнал). После согласия появляется семейная ссылка.

## Проверка микрофона
`/mic-test.html` — отдельная страница без сборки: `getUserMedia`, уровень сигнала, запись 3 с и проигрывание. Результат каждого запуска пишется в таблицу `mic_reports`.

## Запуск
```bash
npm install
cp .env.example .env.local   # заполнить
npm run web                  # dev-сервер (только фронт)
npm test                     # тесты проверки initData
npm run typecheck
npm run build:web            # статика в dist/ (её отдаёт Vercel)
```
Для API локально: `vercel dev`.

## Настройка (один раз)
1. **@BotFather:** создать бота → Bot Settings → Configure Mini App → URL `https://<домен>`. Там же **Login Widget**: Allowed URLs `https://<домен>` и `https://<домен>/auth/callback`, взять Client ID и Client Secret.
2. **Supabase:** новый проект, применить `supabase/migrations/0001_init.sql`.
3. **Vercel:** импортировать репозиторий, заполнить переменные из `.env.example`.
