// GET — профиль текущего пользователя.
import { handle, json, loadMe, readSession } from './_lib/server.js';

export const GET = handle(async (req) => json(await loadMe((await readSession(req)).uid)));
