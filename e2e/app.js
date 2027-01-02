// Общее для всех проверок: у каждой свой сервер (scripts/dev.mjs) с чистым профилем, ошибки страницы роняют проверку.
import { test as base, expect } from '@playwright/test';
import { spawn } from 'node:child_process';

/** Полсекунды звука вместо настоящего голоса: быстрее, и губы всё равно двигаются. */
const WAV = (() => { const n = 12000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i * .06) * 9000, 44 + i * 2); return b; })();

export const test = base.extend({
  /** Настройки сервера: FREE=1 — питомца можно менять, DAYS — дни занятий, AGO — экзамен сдан столько дней назад. */
  env: [{ FREE: '1' }, { option: true }],
  /** Какие ошибки в этой проверке ждём. */
  allow: [[], { option: true }],
  home: async ({ env }, use) => {
    const { FREE, DAYS, AGO, ...rest } = process.env; void FREE; void DAYS; void AGO;
    const port = 20000 + Math.floor(Math.random() * 30000), p = spawn('node', ['scripts/dev.mjs'], { env: { ...rest, ...env, PORT: port } });
    await new Promise((ok, no) => { p.stdout.once('data', ok); p.once('exit', () => no(Error('сервер не запустился'))); });
    await use(`http://127.0.0.1:${port}`);
    p.kill();
  },
  page: async ({ page, home, allow }, use) => {
    const wrong = [], ok = (s) => allow.some((a) => s.includes(a));
    page.on('pageerror', (e) => ok(String(e)) || wrong.push(String(e.stack ?? e)));
    page.on('console', (m) => m.type() === 'error' && !ok(m.text() + m.location().url) && wrong.push(m.text() + ' ' + m.location().url));
    await page.route('**/api/voice', (r) => r.fulfill({ contentType: 'audio/wav', body: WAV }));
    page.home = home;
    await use(page);
    expect([...new Set(wrong)], 'ошибки на странице').toEqual([]);
  },
});
export { expect };

export const $ = (page, s) => page.locator(s);
export const me = (page) => page.evaluate(() => fetch('/api/me').then((r) => r.json()));
export const patch = (page, body) => page.evaluate((b) => fetch('/api/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.status), body);
/** Питомец добежал: картинка есть, дорожка следов спрятана. */
export const arrived = async (page) => { await expect($(page, '#pet canvas:visible')).toHaveCount(1); await expect($(page, '#pet')).toHaveAttribute('data-ready', /./, { timeout: 40000 }); await expect($(page, '#coming')).toBeHidden(); };
/** Семья, которая уже выбрала питомца. */
export async function family(page, pet = 'mila', more = {}) {
  await page.goto(page.home + '/?'); await $(page, '#consent, #home').locator('visible=true').first().waitFor();
  await patch(page, { consent: true, age: '7-9', mic: false, plan: [2, 5], ...more }); await patch(page, { pet, name: 'Пуф' });
  await page.goto(page.home); await expect($(page, '#home')).toBeVisible(); await arrived(page);
}
export const topic = (page, name) => $(page, '#topics button').filter({ hasText: name });

/** Снимок холста: сколько разных цветов в середине и сам рисунок в клетках 32×32, чтобы видеть движение. */
export async function look(page, clip) {
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (b) => {
    const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), img = await createImageBitmap(new Blob([bytes], { type: 'image/png' })), c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 32, 32); const d = [...x.getImageData(0, 0, 32, 32).data].filter((_, i) => i % 4 < 3);
    return { colors: new Set(Array.from({ length: 1024 }, (_, i) => d.slice(i * 3, i * 3 + 3).map((v) => v >> 4).join())).size, px: d };
  }, png);
}
export const differ = (a, b) => a.px.reduce((s, v, i) => s + Math.abs(v - b.px[i]), 0) / a.px.length;
/** Середина экрана, где стоит питомец. */
export const middle = (page) => { const { width: w, height: h } = page.viewportSize(); return { x: w * .15, y: h * .2, width: w * .7, height: h * .35 }; };
/** Провести пальцем. */
export async function drag(page, from, to, steps = 12) { await page.mouse.move(...from); await page.mouse.down(); for (let i = 1; i <= steps; i++) { await page.mouse.move(from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await page.waitForTimeout(16); } await page.mouse.up(); }

/** Взрослый открывает свой раздел в тетради: решает пример. */
export async function grown(page) {
  await $(page, '#open-notebook').click(); await $(page, '#notebook summary').click(); const [a, b] = (await $(page, '#gate span').textContent()).match(/\d+/g); await $(page, '#gate input').fill(String(a * b)); await $(page, '#gate button').click(); await expect($(page, '#grown')).toBeVisible();
}
