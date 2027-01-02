import { $, arrived, expect, family, me, patch, test } from './app.js';

test.use({ allow: ['Failed to load resource', 'ERR_', 'Blocked', 'access control', 'Load failed', 'TypeError: Importing'] });
const NET = '**/pet/**';

test('питомец не загрузился: понятные слова и кнопка, по ней всё оживает', async ({ page }) => {
  await family(page, 'mila'); await patch(page, { pet: 'tinto', name: 'Пуф' }); await page.route('**/pet/tinto/**', (r) => r.abort()); await page.reload();
  await expect($(page, '#error p')).toContainText('пропал интернет', { timeout: 40000 }); await page.unroute('**/pet/tinto/**'); await $(page, '#error button').click(); await expect($(page, '#home')).toBeVisible(); await arrived(page); void NET;
});

test('вещь не загрузилась: питомец на месте, вторая попытка надевает', async ({ page }) => {
  await family(page, 'tinto'); let n = 0; await page.route('**/pet/items/**', (r) => (n++ ? r.continue() : r.abort())); await $(page, '#open-closet').click(); await $(page, '.tabs button').filter({ hasText: 'На голову' }).click();
  const hat = $(page, '.items button:enabled').first(); await hat.click(); await expect.poll(() => n).toBe(1); await page.waitForTimeout(400); await hat.click(); await hat.click(); await expect.poll(() => n, { message: 'скачивает ещё раз' }).toBeGreaterThan(1); await expect($(page, '#pet canvas:visible')).toHaveCount(1);
});

test('живая картинка на плитке не загрузилась: вместо неё обычная', async ({ page }) => {
  await family(page, 'mila'); await page.route('**/pet/tiles/**', (r) => r.abort()); await $(page, '#open-closet').click(); await $(page, '.tabs button').first().click();
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#all .pets img')].filter((i) => i.complete && i.naturalWidth).length)).toBe(9);
});

test('наряд не сохранился: ребёнок об этом узнаёт', async ({ page }) => {
  await family(page, 'mila'); await page.route('**/api/me', (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 500, json: { error: 'broken' } }) : r.continue())); await $(page, '#open-closet').click(); await $(page, '.items button').nth(3).click(); await $(page, '#closet .main').click();
  await expect($(page, '#bubble')).toContainText('не сохранился'); expect((await me(page)).look.coat).toBeUndefined();
});

test('вход истёк: показывает вход, а не ошибку', async ({ page }) => {
  await page.route('**/api/me', (r) => r.fulfill({ status: 401, json: { error: 'login' } })); await page.goto(page.home); await expect($(page, '#login')).toBeVisible(); expect(await page.evaluate(() => localStorage.token ?? null)).toBe(null);
});
