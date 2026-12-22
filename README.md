# ¡Oye Tutor!

Ребёнок объясняет пушистому питомцу то, что узнал. Питомец думает, отвечает голосом и записывает мысль в тетрадь.
Одно приложение работает как Telegram Mini App и как PWA со входом через Telegram.

- `public/` — приложение без сборки. `pets.js` рисует питомцев (WebGL2) и хранит каталог нарядов и наград.
- `api/` — функции Vercel: вход, профиль, разговор, озвучка, вебхук бота.
- `db/schema.sql` — таблицы Neon Postgres. В новой базе выполнить один раз до запуска; в базе проекта уже выполнен.

## Что хранится

Номер в Telegram, возрастная группа, разрешение на микрофон, питомец, его имя и наряд, записи тетради.
Голос и переписка не сохраняются. Слух и ответы — Cloudflare Workers AI: не хранит данные и не учится на них. Голос питомца считается на нашем сервере (Piper).
Бесплатно 10 000 нейронов в сутки, это примерно 400 реплик на всех. Карта не нужна: после лимита питомец просит прийти завтра.
Голос Irina из RHVoice: лицензия набора данных неизвестна, до платного выпуска голос заменить.

## Переменные в Vercel

`DATABASE_URL`, `SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CLIENT_SECRET`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN` (токен Workers AI).

## После первого выпуска

1. Открыть `https://oyetutor.vercel.app/api/telegram-webhook?setup=1`: бот получит кнопку приложения.
2. В BotFather → Login Widget должны быть разрешены `https://oyetutor.vercel.app` и `https://oyetutor.vercel.app/auth/callback`.

## Проверка

`npm install && npm run build && npm test`
