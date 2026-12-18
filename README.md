# ¡Oye Tutor!

Один веб-билд Expo (`src/app`) работает и как **Telegram Mini App**, и как **PWA**. API — функции Vercel (`api/`), данные — Postgres в Neon (`db/migrations`). Клиенты к базе не подключаются, права проверяет сервер.

## Вход
- **Mini App:** клиент отправляет `Telegram.WebApp.initData` в `POST /api/auth/telegram-webapp`, сервер проверяет подпись HMAC токеном бота и выдаёт сессию (JWT, 30 дней).
- **PWA / браузер:** «Log In With Telegram» (OpenID Connect + PKCE): `/api/auth/telegram-start` → `oauth.telegram.org/auth` → `/auth/callback` → `POST /api/auth/telegram-oidc`, сервер проверяет `id_token` по JWKS Telegram.
- **Ребёнок без Telegram:** семейная ссылка `/join?code=…` от родителя. В Telegram — `t.me/<бот>?startapp=join_<код>`.

## Родитель и согласие
Первый вход через Telegram — родитель. Он заполняет `/consent`: имя и год рождения ребёнка, переключатели «по каким вопросам решаю я» (`src/consent.ts`) и подтверждение. Каждое изменение — новая строка в `parent_consents` (журнал). После согласия появляется семейная ссылка. Пока один ребёнок на семью: ссылка одноразовая.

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
Уже сделано: база Neon `oyetutor` (Франкфурт, схема применена), проект Vercel `oyetutor` с `DATABASE_URL`, `SESSION_SECRET`, `EXPO_PUBLIC_BOT_USERNAME`.

Остаётся руками:
1. **Vercel → oyetutor → Settings → Environment Variables:** `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CLIENT_SECRET` (тип Sensitive), затем Redeploy. Продакшен-адрес `oyetutor.vercel.app` начинает отдавать приложение после слияния в `main`.
2. **@BotFather → @Oye_Tutor_bot → Bot Settings → Configure Mini App:** URL `https://oyetutor.vercel.app`.
3. **Мини-приложение @BotFather (t.me/botfather?startapp) → @Oye_Tutor_bot → Login Widget:** Allowed URLs `https://oyetutor.vercel.app` и `https://oyetutor.vercel.app/auth/callback`; оттуда же Client Secret для шага 1.
4. После деплоя один раз открыть `https://oyetutor.vercel.app/api/telegram-webhook?setup=1`: регистрирует вебхук (бот отвечает на /start кнопкой приложения) и кнопку меню «Открыть».
