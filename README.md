# ¡Oye Tutor!

Ребёнок объясняет пушистому питомцу то, что узнал. Питомец думает, отвечает голосом и записывает мысль в тетрадь.
Одно приложение работает как Telegram Mini App и как PWA со входом через Telegram.

- `public/` — приложение без сборки. `pets.js` рисует питомцев (WebGL2) и хранит каталог нарядов и наград.
- `api/` — функции Vercel: вход, профиль, разговор, озвучка, вебхук бота.
- `db/schema.sql` — таблицы Neon Postgres. В новой базе выполнить один раз до запуска; в базе проекта уже выполнен.

## Что хранится

Номер в Telegram, возрастная группа, разрешение на микрофон, питомец, его имя и наряд, записи тетради.
Голос и переписка не сохраняются. ИИ вызывается через Vercel AI Gateway с запретом хранить данные и учиться на них.

## Переменные в Vercel

`DATABASE_URL`, `SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CLIENT_SECRET`. Ключ для ИИ не нужен.

## После первого выпуска

1. Открыть `https://oyetutor.vercel.app/api/telegram-webhook?setup=1`: бот получит кнопку приложения.
2. В BotFather → Login Widget должны быть разрешены `https://oyetutor.vercel.app` и `https://oyetutor.vercel.app/auth/callback`.

## Проверка

`npm install && npm test`
