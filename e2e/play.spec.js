import { $, drag, expect, family, look, test, topic } from './app.js';

const toy = (page, id) => $(page, `.toys [data-toy=${id}]`), painted = (page) => page.evaluate(() => { const c = document.querySelector('#toys'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 64) n += d[i] > 20; return n; });

test('мяч у Зефира: бросок вниз не двигает страницу, он за ним бежит', async ({ page }) => {
  await family(page, 'zefir'); await topic(page, 'Поиграть').click(); await expect($(page, '#play')).toBeVisible(); await expect($(page, '.toys button')).toHaveCount(3); await expect(toy(page, 'ball')).toHaveAttribute('aria-pressed', 'true'); await page.waitForTimeout(2500);
  const { width: w, height: h } = page.viewportSize(), a = await look(page); await drag(page, [w * .5, h * .5], [w * .3, h * .75], 6); await page.waitForTimeout(1500);
  expect(await page.evaluate(() => [scrollY, document.documentElement.scrollTop])).toEqual([0, 0]); expect((await look(page)).px).not.toEqual(a.px);
  await $(page, '#play .main').click(); await expect($(page, '#home')).toBeVisible(); await expect(topic(page, 'Поиграть')).toBeVisible();
});

for (const pet of ['snezhok', 'tinto', 'lila', 'zhuzha']) {
  test(`шарик и пузыри у ${pet}`, async ({ page }) => {
    await family(page, pet); await topic(page, 'Поиграть').click(); await toy(page, 'balloon').click(); await expect($(page, '#play .hint')).toContainText('шарик'); await expect.poll(() => painted(page)).toBeGreaterThan(5);
    const { width: w, height: h } = page.viewportSize(); await page.mouse.click(w * .6, h * .3); await page.waitForTimeout(500); await toy(page, 'bubbles').click(); await expect($(page, '#play .hint')).toContainText('пузырь');
    await page.waitForTimeout(200); await page.mouse.move(w * .2, h * .2); await page.mouse.down(); await page.waitForTimeout(900); expect(await painted(page), 'пузырь надувается').toBeGreaterThan(5); await page.mouse.up();
    await $(page, '#play .main').click(); await expect($(page, '#toys')).toBeHidden(); await expect($(page, '#home')).toBeVisible();
  });
}

test('ушёл из игры в разговор: игрушек на экране не осталось', async ({ page }) => {
  await family(page, 'tinto'); await topic(page, 'Поиграть').click(); await toy(page, 'bubbles').click(); await page.waitForTimeout(1500); await $(page, '#play .main').click(); await $(page, '#mic').click();
  await $(page, '#type input').fill('Луна круглая'); await $(page, '#type button').click(); await expect($(page, '#learned')).toBeVisible(); expect(await painted(page)).toBe(0); await expect($(page, '#toys')).toBeHidden();
});

test('позвал играть, пока питомец ещё бежит: мяч появляется, когда он прибежал', async ({ page }) => {
  await family(page, 'zefir'); await page.route('**/pet/zefir/**', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue(); }); await page.reload(); await topic(page, 'Поиграть').click();
  await expect(toy(page, 'ball')).toHaveAttribute('aria-pressed', 'true', { timeout: 30000 }); await expect($(page, '.toys button')).toHaveCount(3);
});
