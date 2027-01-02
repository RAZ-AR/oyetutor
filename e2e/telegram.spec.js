import { $, arrived, drag, expect, test } from './app.js';

/** Поддельный Telegram: записывает, о чём его просит приложение. */
const FAKE = (version) => `window.TG=[];const say=(n)=>(...a)=>{TG.push([n,...a])};window.Telegram={WebApp:{initData:'user=1&hash=x',initDataUnsafe:{user:{language_code:'de'}},isVersionAtLeast:(v)=>${version}>=+v,ready:say('ready'),expand:say('expand'),disableVerticalSwipes:say('disableVerticalSwipes'),setHeaderColor:say('setHeaderColor'),requestWriteAccess:say('requestWriteAccess'),close:say('close')}}`;
const open = async (page, version = 8) => {
  let sent; await page.addInitScript(() => { Storage.prototype.setItem = new Proxy(Storage.prototype.setItem, { apply: (f, t, a) => { (window.STORED ??= []).push(a[0]); return f.apply(t, a); } }); });
  await page.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE(version) }));
  await page.route('**/api/auth', async (r) => { sent = r.request().postDataJSON(); const me = await (await fetch(page.home + '/api/me')).json(); return r.fulfill({ json: { token: 'tg', me } }); });
  await page.goto(page.home + '/#tgWebAppData=x'); return () => sent;
};
const asked = (page, name) => page.evaluate((n) => TG.filter((c) => c[0] === n), name);

test('внутри Telegram: входит сам, на языке телефона, и просит не сворачиваться от пальца вниз', async ({ page }) => {
  const sent = await open(page); await expect($(page, '#consent')).toBeVisible(); expect(sent()).toEqual({ initData: 'user=1&hash=x' }); await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  for (const n of ['ready', 'expand', 'disableVerticalSwipes']) expect(await asked(page, n), n).toHaveLength(1);
  await page.getByText('5–7', { exact: true }).click(); await $(page, '[name=remind]').check(); await $(page, '[name=agree]').check(); await $(page, '#consent .main').click(); expect(await asked(page, 'requestWriteAccess')).toHaveLength(1);
  await $(page, '#all .pets button').nth(4).click(); await arrived(page); expect((await asked(page, 'setHeaderColor')).at(-1)[1]).toBe('#69c6ec'); // шапка продолжает небо
  await $(page, '#choose .main').click(); await expect($(page, '#home')).toBeVisible();
  await $(page, '#open-notebook').click(); await $(page, '#notebook summary').click(); await $(page, '#delete').click(); await $(page, '#delete').click(); await expect.poll(() => asked(page, 'close')).toHaveLength(1);
});

test('старый Telegram: нет новых команд — приложение всё равно работает', async ({ page }) => {
  await open(page, 6.1); await expect($(page, '#consent')).toBeVisible(); expect(await asked(page, 'disableVerticalSwipes')).toHaveLength(0); expect(await asked(page, 'setHeaderColor')).toHaveLength(0);
});

test('ведёт пальцем вниз по питомцу: страница не прокручивается и не тянется', async ({ page }) => {
  await open(page); await page.evaluate(async () => { for (const b of [{ consent: true, age: '7-9' }, { pet: 'tinto', name: 'T' }]) await fetch('/api/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); }); await page.reload(); await expect($(page, '#home')).toBeVisible(); await arrived(page);
  const { width: w, height: h } = page.viewportSize(); await drag(page, [w / 2, h * .3], [w / 2, h * .85]); expect(await page.evaluate(() => scrollY)).toBe(0);
  const chain = await page.evaluate(() => { const out = []; for (let e = document.querySelector('#pet canvas:not([hidden])'); e; e = e.parentElement) out.push(getComputedStyle(e).touchAction); return out; }); expect(chain).toContain('none');
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});
