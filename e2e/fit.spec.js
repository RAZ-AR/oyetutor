// Ничего не вылезает за край и по всему легко попасть пальцем: на маленьком, обычном и большом экране, на всех языках.
import { $, expect, family, grown, test, topic } from './app.js';

const check = (page, where) => page.evaluate((where) => {
  const bad = []; if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(`${where}: экран шире телефона`);
  for (const e of document.querySelectorAll('button, input, select, h1, p')) {
    const r = e.getBoundingClientRect(), rail = e.closest('.tabs, .items'); if (!r.width || !e.checkVisibility({ visibilityProperty: true })) continue; const name = `${where}: ${e.id || e.textContent.trim().slice(0, 30) || e.className || e.name}`;
    if (!rail && (r.left < -1 || r.right > innerWidth + 1)) bad.push(name + ' — за краем'); if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 36) bad.push(`${name} — мелкая: ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (e.tagName === 'BUTTON' && e.id !== 'mic' /* вокруг неё светящийся ореол */ && e.scrollWidth > e.clientWidth + 2) bad.push(name + ' — текст не влез');
  }
  const main = [...document.querySelectorAll('.main')].find((b) => b.checkVisibility()); if (main && !main.closest('.sheet')) { const r = main.getBoundingClientRect(); if (r.bottom > innerHeight + 1) bad.push(where + ': главная кнопка ниже экрана'); } return bad;
}, where);

for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [844, 390]]) {
  test(`экран ${w}×${h}: пять языков, все места`, async ({ page }) => {
    test.setTimeout(150000); await page.setViewportSize({ width: w, height: h }); await family(page, 'tinto'); const bad = [];
    for (const lang of ['ru', 'en', 'fr', 'es', 'de']) {
      await page.evaluate((l) => { localStorage.lang = l; }, lang); await page.reload(); await expect($(page, '#home')).toBeVisible(); bad.push(...await check(page, `${lang} дом`));
      await $(page, '#open-closet').click(); bad.push(...await check(page, `${lang} наряды`)); await $(page, '.tabs button').last().click(); bad.push(...await check(page, `${lang} наклейки`));
      await $(page, '.tabs button').first().click(); bad.push(...await check(page, `${lang} питомцы`)); await $(page, '#all .pets button').nth(4).click(); bad.push(...await check(page, `${lang} выбор`)); await $(page, '#choose .main').click(); await expect($(page, '#home')).toBeVisible();
      await $(page, '#topics .now').first().click(); await page.waitForTimeout(300); bad.push(...await check(page, `${lang} вопрос`)); await page.reload(); await expect($(page, '#home')).toBeVisible(); await $(page, '#open-notebook').click(); bad.push(...await check(page, `${lang} тетрадь`)); await $(page, '#notebook header button').click(); await grown(page); bad.push(...await check(page, `${lang} взрослому`)); await $(page, '#settings').click(); bad.push(...await check(page, `${lang} настройки`)); await $(page, '#consent header button').click();
    }
    void topic; expect(bad).toEqual([]);
  });
}
