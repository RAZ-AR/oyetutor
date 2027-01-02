import { $, arrived, differ, expect, family, look, me, middle, patch, test, topic } from './app.js';

test('новая семья: согласие, девять питомцев, знакомство и первая ошибка питомца', async ({ page }) => {
  await page.goto(page.home);
  await expect($(page, '#consent')).toBeVisible();
  await $(page, '#consent .main').click();
  await expect($(page, '#consent')).toBeVisible(); // без возраста и согласия дальше нельзя
  await page.getByText('7–9', { exact: true }).click();
  await $(page, '[name=remind]').check(); await expect($(page, '#plan')).toBeVisible();
  await $(page, '[name=agree]').check(); await $(page, '#consent .main').click();
  const tiles = $(page, '#all .pets button'); await expect(tiles).toHaveCount(9);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#all .pets img')].filter((i) => i.complete && i.naturalWidth).length)).toBe(9);
  await expect($(page, '#all header button')).toBeHidden(); // выбрать надо обязательно
  await tiles.filter({ hasText: 'Тинто' }).click();
  await expect($(page, '#choose h1')).toHaveText('Тинто'); await arrived(page);
  await $(page, '#open-all').click(); await tiles.filter({ hasText: 'Лила' }).click(); await arrived(page); // передумал
  await $(page, '#choose .main').click();
  await expect($(page, '#home')).toBeVisible(); await expect($(page, '#bubble')).not.toBeEmpty(); await expect($(page, '#type')).toBeVisible();
  const m = await me(page); expect([m.pet, m.name, m.age, m.mic, m.remind]).toEqual(['lila', 'Пуф', '7-9', false, true]);
});

for (const pet of ['snezhok', 'mila', 'ugolek', 'zefir', 'tinto', 'lila', 'gromych', 'zhuzha', 'pik']) {
  test(`питомец ${pet}: прибегает, виден и живой`, async ({ page }) => {
    await family(page, pet); await page.waitForTimeout(1200);
    const a = await look(page, middle(page)); expect(a.colors, 'на холсте кто-то есть').toBeGreaterThan(12);
    await expect.poll(async () => differ(a, await look(page, middle(page))), { message: 'питомец двигается', timeout: 12000 }).toBeGreaterThan(.15);
  });
}

test('быстро перебирает питомцев: остаётся последний и только один холст', async ({ page }) => {
  await family(page, 'snezhok'); await $(page, '#open-closet').click(); await $(page, '.tabs button').first().click();
  for (const name of ['Громыч', 'Зефир', 'Тинто', 'Лила', 'Мила']) { await $(page, '#all .pets button').filter({ hasText: name }).click(); await $(page, '#open-all').click(); }
  await $(page, '#all .pets button').filter({ hasText: 'Пик' }).click(); await arrived(page); await expect($(page, '#choose h1')).toHaveText('Пик');
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('#pet canvas').length), { timeout: 20000 }).toBeLessThanOrEqual(2); // малыши могут ждать рядом, тяжёлый один
  await $(page, '#choose .main').click(); await expect($(page, '#home')).toBeVisible(); expect((await me(page)).pet).toBe('pik');
});

test.describe('раз в месяц', () => {
  test.use({ env: {} });
  test('после смены другие питомцы закрыты, а имя менять можно', async ({ page }) => {
    await family(page, 'mila'); expect(await patch(page, { pet: 'tinto', name: 'Пуф' })).toBe(200); await page.reload(); await arrived(page);
    await $(page, '#open-closet').click(); await $(page, '.tabs button').first().click();
    await expect($(page, '#pet-rule')).toContainText('можно будет выбрать'); await expect($(page, '#all .pets button:disabled')).toHaveCount(8);
    await $(page, '#all .pets button:enabled').click(); await $(page, '#choose [name=name]').fill('Дракоша'); await $(page, '#choose .main').click();
    await expect($(page, '#home h1')).toHaveText('Дракоша');
  });
});

test('язык: взрослый выбирает при подключении, он в профиле и важнее языка телефона', async ({ page }) => {
  await page.goto(page.home); const title = $(page, '#consent h1'), seen = new Set();
  for (const id of ['en', 'fr', 'es', 'de', 'ru', 'es']) { await $(page, `#tongue [value=${id}]`).check({ force: true }); await expect(page.locator('html')).toHaveAttribute('lang', id); seen.add(await title.textContent()); }
  expect(seen.size).toBe(5); await page.getByText('7–9', { exact: true }).click(); await $(page, '[name=agree]').check(); await $(page, '#consent .main').click(); await expect($(page, '#all')).toBeVisible(); expect((await me(page)).lang).toBe('es');
  await page.evaluate(() => localStorage.setItem('lang', 'fr')); await page.reload(); await expect(page.locator('html')).toHaveAttribute('lang', 'es'); // другой телефон: язык семьи важнее
});

test('настройки и удаление: спрашивает второй раз, потом начинает с чистого листа', async ({ page }) => {
  await family(page); await $(page, '#open-notebook').click(); await $(page, '#notebook summary').click(); await $(page, '#settings').click();
  await expect($(page, '#consent h1')).toHaveText('Настройки'); await expect($(page, '#agree')).toBeHidden(); await page.getByText('9–11', { exact: true }).click(); await $(page, '#consent .main').click(); await expect($(page, '#home')).toBeVisible(); expect((await me(page)).age).toBe('9-11');
  await $(page, '#open-notebook').click(); if (!await $(page, '#delete').isVisible()) await $(page, '#notebook summary').click();
  await $(page, '#delete').click(); await expect($(page, '#delete')).toContainText('Точно'); expect((await me(page)).pet).toBe('mila');
  await $(page, '#delete').click(); await expect($(page, '#consent')).toBeVisible(); expect((await me(page)).pet).toBe(null); void topic;
});

test('язык в настройках: «Закрыть» ничего не меняет, «Сохранить» меняет всё приложение', async ({ page }) => {
  await family(page, 'mila', { lang: 'ru' }); const html = page.locator('html'), open = async () => { await $(page, '#open-notebook').click(); if (!await $(page, '#settings').isVisible()) await $(page, '#notebook summary').click(); await $(page, '#settings').click(); };
  await open(); await expect($(page, '#tongue [value=ru]')).toBeChecked(); await $(page, '#tongue [value=de]').check({ force: true }); await expect($(page, '#consent h1')).toHaveText('Einstellungen'); await $(page, '#consent header button').click();
  await expect($(page, '#home')).toBeVisible(); await expect(html).toHaveAttribute('lang', 'ru'); expect((await me(page)).lang).toBe('ru');
  await open(); await $(page, '#tongue [value=es]').check({ force: true }); await $(page, '#consent .main').click(); await expect($(page, '#home')).toBeVisible(); await expect($(page, '#mic')).toHaveText('Escribir'); const m = await me(page); expect([m.lang, m.age, m.pet, m.name]).toEqual(['es', '7-9', 'mila', 'Пуф']);
  await $(page, '#mic').click(); await $(page, '#type input').fill('Las hojas son verdes porque atrapan la luz'); await $(page, '#type button').click(); await expect($(page, '#bubble')).toContainText('hojas');
});
