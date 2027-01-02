import { $, expect, family, grown, me, test, topic } from './app.js';

const write = async (page, text) => { await $(page, '#type input').fill(text); await $(page, '#type button').click(); };

test('пишет питомцу: ответ, запись в тетради, занятие засчитано', async ({ page }) => {
  await family(page); await $(page, '#mic').click(); await write(page, 'Листья зелёные, потому что ловят свет');
  await expect($(page, '#bubble')).toContainText('листья зелёные'); await expect($(page, '#learned')).toBeVisible();
  await write(page, 'Вода превращается в пар'); await expect($(page, '#learned')).toHaveText('Занятие засчитано!'); await expect($(page, '#week svg.on')).toHaveCount(1);
  await expect($(page, '#mic')).toBeEnabled(); await $(page, '#open-notebook').click(); await expect($(page, '#notebook li')).toHaveCount(2);
});

test.describe('пропал интернет', () => {
  test.use({ allow: ['Failed to load resource', 'ERR_FAILED', '/api/talk', 'Blocked'] });
  test('сказанное не теряется: «Повторить» отправляет то же самое и не засчитывает дважды', async ({ page }) => {
    await family(page); let down = true; const sent = []; await page.route('**/api/talk', (r) => { sent.push(r.request().postDataJSON()); return down ? r.abort() : r.continue(); });
    await $(page, '#mic').click(); await write(page, 'Луна круглая'); await expect($(page, '#bubble')).toContainText('пропал интернет'); await expect($(page, '#mic')).toHaveText('Повторить');
    down = false; await $(page, '#mic').click(); await expect($(page, '#learned')).toBeVisible();
    expect(sent.map((b) => b.text)).toEqual(['Луна круглая', 'Луна круглая']); expect(sent[0].try).toBe(sent[1].try);
  });
});

test('голос: записывает и отправляет, а если микрофона нет — предлагает написать', async ({ page }, info) => {
  await family(page, 'zefir', { mic: true }); let audio; page.on('request', (r) => { if (r.url().endsWith('/api/talk')) audio = r.postDataJSON().audio; });
  await $(page, '#mic').click();
  if (info.project.name === 'iPhone') { await expect($(page, '#bubble')).toContainText('Напиши мне'); return expect($(page, '#type')).toBeVisible(); } // в проверочном Safari микрофона нет
  await expect($(page, '#mic')).toHaveText('Готово'); await expect($(page, '#mic')).toHaveClass(/on/); await page.waitForTimeout(1200); await $(page, '#mic').click();
  await expect.poll(() => audio?.length ?? 0).toBeGreaterThan(20000); expect(Buffer.from(audio, 'base64').subarray(0, 4).toString()).toBe('RIFF'); await expect($(page, '#learned')).toBeVisible();
});

test('весь урок: ошибка питомца, история, вопросы, экзамен, пересдача, медаль и итог взрослому', async ({ page }) => {
  test.setTimeout(150000); await family(page); await topic(page, 'Узнать историю').click(); const chip = $(page, '#topics .now'), talk = $(page, '#type input');
  const state = () => page.evaluate(() => ['#story', '#topics', '#bubble', '#learned'].map((q) => { const e = document.querySelector(q); return e.checkVisibility() ? e.textContent : ''; }).join('|'));
  await write(page, 'Потому что Солнце уходит спать');
  for (let i = 0; i < 40; i++) { // идём туда, куда зовёт главная кнопка, как ребёнок
    await $(page, '#story:visible, #topics:visible').first().waitFor(); await page.waitForTimeout(150); const was = await state(), now = await chip.isVisible() ? await chip.textContent() : '', sure = topic(page, 'Точно знаю'); if (now.includes('экзамен')) break;
    if (await $(page, '#story').isVisible()) await $(page, '#story-done').click(); else if (now) await chip.click(); else if (await sure.isVisible()) await sure.click(); else await write(page, `Вот как это бывает, ${i}`);
    await expect.poll(state).not.toBe(was);
  }
  const exam = async () => { await topic(page, 'Пойти на экзамен').click(); await topic(page, /^4$/).click(); for (let i = 0; i < 4; i++) { await expect($(page, '#question b')).toContainText(`${i + 1} из`, { timeout: 20000 }); await expect(topic(page, 'Дальше')).toBeVisible({ timeout: 20000 }); await topic(page, 'Дальше').click(); } };
  await exam(); await expect($(page, '#bubble')).toContainText('Верных ответов: 3 из 4');
  await topic(page, 'Объяснить ещё').click(); await write(page, 'Теперь точно верно'); await expect(chip).toContainText('экзамен', { timeout: 20000 });
  await exam(); await expect($(page, '#bubble')).toContainText('Экзамен сдан'); await expect($(page, '#learned')).toContainText('новая вещь');
  await topic(page, 'Домой').click(); await $(page, '#open-notebook').click(); await expect($(page, '#notebook li')).toHaveCount(4); await $(page, '#notebook header button').click(); await grown(page); await $(page, '#open-report').click();
  await expect($(page, '#report section')).toHaveCount(1); await expect($(page, '#report q')).not.toHaveCount(0); expect(Object.values((await me(page)).lessons)[0].passed_at).toBeTruthy();
});

test.describe('подарок', () => {
  const day = (n) => new Date(Date.now() - n * 864e5), monday = (day(0).getDay() + 6) % 7, iso = (d) => d.toLocaleDateString('sv');
  test.use({ env: { FREE: '1', DAYS: [iso(day(monday + 7)), iso(day(monday + 6))].join() } });
  test('неделя закончена: выбирает из двух, вещь сразу на питомце', async ({ page }) => {
    await family(page, 'tinto'); await $(page, '#topics .now').first().click(); const gifts = $(page, '#topics .gift'); await expect(gifts).toHaveCount(2); await gifts.first().click();
    await expect(gifts).toHaveCount(0); const m = await me(page); expect([m.gifts, m.look.head]).toEqual([['head/wizard'], 'wizard']);
  });
});
