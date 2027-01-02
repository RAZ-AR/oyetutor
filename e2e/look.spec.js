import { $, arrived, differ, drag, expect, family, look, me, middle, patch, test } from './app.js';

const tab = (page, name) => $(page, '.tabs button').filter({ hasText: name }).click(), saved = async (page) => (await me(page)).look, stickers = async (page) => (await saved(page)).stickers ?? [];
const act = (page, id) => $(page, `.stick [data-act=${id}]`).click();
/** Где на экране выбранная наклейка. У малышей рамка нарисована в 3D, поэтому берёмся за середину живота: выбранная наклейка сама прыгает под палец. */
const ring = async (page) => {
  await expect($(page, '.stick [data-act=remove]')).toBeEnabled(); await page.waitForTimeout(700); const r = $(page, '.sticker-ring:visible');
  if (await r.count()) { const b = await r.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }
  return [page.viewportSize().width / 2, (await $(page, '#closet').boundingBox()).y * .7];
};

test('наряд: цвет, фон и вещи надеваются, снимаются и остаются после перезагрузки', async ({ page }) => {
  await family(page, 'zefir'); await page.waitForTimeout(800); const was = await look(page, middle(page)); await $(page, '#open-closet').click();
  await $(page, '.items button').nth(2).click(); await tab(page, 'Фон'); await $(page, '.items button').filter({ hasText: 'Луг' }).or($(page, '.items button').nth(1)).first().click();
  await tab(page, 'На голову'); const hat = $(page, '.items button:enabled').first(); await hat.click(); await expect(hat).toHaveAttribute('aria-pressed', 'true');
  await tab(page, 'На шею'); await $(page, '.items button:enabled').first().click(); await expect.poll(async () => Object.keys(await saved(page)).sort()).toEqual(['coat', 'head', 'neck', 'scene']);
  await expect($(page, '.items button:disabled').first()).toContainText(/Подарок|За /);
  await $(page, '#closet .main').click(); await page.waitForTimeout(1500); expect(differ(was, await look(page, middle(page)))).toBeGreaterThan(5);
  const now = await saved(page); await page.reload(); await arrived(page); expect(await saved(page)).toEqual(now);
  await $(page, '#open-closet').click(); await tab(page, 'На голову'); await $(page, '.items [aria-pressed=true]').click(); await expect.poll(async () => (await saved(page)).head ?? null).toBe(null);
});

test('у круглых вместо «На шею» — «Вокруг», у зверей наоборот', async ({ page }) => {
  for (const [pet, name] of [['ugolek', 'Вокруг'], ['lila', 'Вокруг'], ['tinto', 'На шею'], ['pik', 'На шею']]) {
    await family(page, pet); await $(page, '#open-closet').click(); await tab(page, name); await $(page, '.items button:enabled').first().click(); await expect.poll(async () => (await saved(page)).neck ?? '').not.toBe(''); await patch(page, { look: {} });
  }
});

for (const pet of ['mila', 'zefir', 'tinto', 'lila', 'gromych', 'pik']) {
  test(`наклейки у ${pet}: поставил, увёл пальцем, увеличил, повернул, снял`, async ({ page }) => {
    await family(page, pet); await $(page, '#open-closet').click(); await tab(page, 'Стикеры'); await page.waitForTimeout(900); await $(page, '.items button').nth(1).click();
    const at = await ring(page); await expect.poll(async () => (await stickers(page)).length).toBe(1); const [a] = await stickers(page); expect(a.id).toBe('heart');
    await drag(page, at, [at[0] - 40, at[1] - 30]); await expect.poll(async () => JSON.stringify((await stickers(page))[0].p)).not.toBe(JSON.stringify(a.p));
    const to = await ring(page); if (pet !== 'mila') expect(Math.hypot(to[0] - at[0], to[1] - at[1]), 'наклейка ушла за пальцем').toBeGreaterThan(14);
    await act(page, 'bigger'); await act(page, 'spin'); await expect.poll(async () => (await stickers(page))[0].s).toBeGreaterThan(a.s); const [b] = await stickers(page); expect(b.r).not.toBe(a.r);
    await $(page, '#closet .main').click(); await page.reload(); await arrived(page); expect(await stickers(page)).toEqual([b]);
    await $(page, '#open-closet').click(); await tab(page, 'Стикеры'); await page.waitForTimeout(900); await $(page, '.items button').nth(3).click(); await ring(page); await act(page, 'remove'); await expect.poll(() => stickers(page)).toEqual([b]);
  });
}

test('наклеек не больше десяти, а на спину клеятся после поворота', async ({ page }) => {
  await family(page, 'snezhok'); await $(page, '#open-closet').click(); await tab(page, 'Стикеры'); await page.waitForTimeout(800);
  await $(page, '.items button').nth(0).click(); await act(page, 'around'); await act(page, 'around'); await page.waitForTimeout(1800); await $(page, '.items button').nth(1).click();
  await expect.poll(async () => (await stickers(page)).length).toBe(2); const [front, back] = await stickers(page); expect(front.p[2]).toBeGreaterThan(0); expect(back.p[2]).toBeLessThan(0);
  for (let i = 2; i < 10; i++) await $(page, '.items button').nth(i).click(); await expect($(page, '.items button:enabled')).toHaveCount(0); await expect.poll(async () => (await stickers(page)).length).toBe(10);
  await act(page, 'remove'); await expect($(page, '.items button:enabled')).not.toHaveCount(0);
});

test('наклейка переезжает с одного питомца на другого и обратно на то же место', async ({ page }) => {
  const s = [{ id: 'star', p: [.2, 1, .6], s: .42, r: 0 }]; await family(page, 'mila'); await patch(page, { look: { stickers: s } });
  for (const pet of ['tinto', 'gromych', 'mila']) { await patch(page, { pet, name: 'Пуф' }); await page.reload(); await arrived(page); await $(page, '#open-closet').click(); await tab(page, 'Стикеры'); await page.waitForTimeout(700); expect(await stickers(page)).toEqual(s); }
});

test('прервал на полпути: наклейка остаётся там, куда её довели', async ({ page }) => {
  await family(page, 'mila'); await $(page, '#open-closet').click(); await tab(page, 'Стикеры'); await page.waitForTimeout(800); await $(page, '.items button').nth(1).click(); const at = await ring(page), [a] = await stickers(page);
  await page.mouse.move(...at); await page.mouse.down(); for (let i = 1; i < 9; i++) { await page.mouse.move(at[0] - i * 5, at[1] - i * 3); await page.waitForTimeout(20); }
  await page.evaluate(() => document.querySelector('#closet .main').click()); await expect.poll(async () => JSON.stringify((await stickers(page))[0].p)).not.toBe(JSON.stringify(a.p)); await page.mouse.up();
});

test('телефон забрал графику во время наклеек: питомец возвращается, и наклейки снова двигаются', async ({ page }) => {
  await family(page, 'mila'); await $(page, '#open-closet').click(); await tab(page, 'Стикеры'); await page.waitForTimeout(800); await $(page, '.items button').nth(1).click(); await expect.poll(async () => (await stickers(page)).length).toBe(1);
  await page.evaluate(async () => { const x = document.querySelector('#pet canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise((r) => setTimeout(r, 800)); x.restoreContext(); });
  await page.waitForTimeout(1500); await arrived(page); await page.waitForTimeout(1500); await $(page, '.items button').nth(2).click(); const at = await ring(page), was = JSON.stringify(await stickers(page));
  await drag(page, at, [at[0] + 30, at[1] - 30]); await expect.poll(async () => JSON.stringify(await stickers(page))).not.toBe(was);
});

test('двумя пальцами: наклейка растёт и крутится', async ({ page }, info) => {
  test.skip(info.project.name === 'iPhone', 'два пальца умеет изображать только Chrome'); await family(page, 'tinto'); await $(page, '#open-closet').click(); await tab(page, 'Стикеры'); await page.waitForTimeout(900); await $(page, '.items button').nth(1).click(); const [x, y] = await ring(page), [a] = await stickers(page), cdp = await page.context().newCDPSession(page);
  const touch = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) }); await touch('touchStart', [x, y]); await touch('touchStart', [x, y], [x + 40, y]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [x, y], [x + 40 + i * 4, y + i * 4]); await page.waitForTimeout(20); } await touch('touchEnd');
  await expect.poll(async () => (await stickers(page))[0].s).toBeGreaterThan(a.s * 1.3); expect(Math.abs((await stickers(page))[0].r - a.r)).toBeGreaterThan(.2); expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
});
