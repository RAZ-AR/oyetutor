// node --experimental-strip-types --test api/_lib/telegram.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyInitData } from './telegram.ts';

const TOKEN = '123456:TEST';
const NOW = 1_800_000_000;

function sign(fields: Record<string, string>) {
  const dcs = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  const hash = createHmac('sha256', secret).update(dcs).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}

const fields = { auth_date: String(NOW - 10), user: JSON.stringify({ id: 42, first_name: 'Арм' }), start_param: 'join_ABC', query_id: 'q1' };

test('валидная подпись', () => {
  const r = verifyInitData(sign(fields), TOKEN, 3600, NOW);
  assert.equal(r.user.id, 42);
  assert.equal(r.startParam, 'join_ABC');
});

test('подделанный user отклоняется', () => {
  const s = sign(fields).replace('42', '43');
  assert.throws(() => verifyInitData(s, TOKEN, 3600, NOW), /подпись/);
});

test('чужой токен бота отклоняется', () => {
  assert.throws(() => verifyInitData(sign(fields), '999:OTHER', 3600, NOW), /подпись/);
});

test('устаревшие данные отклоняются', () => {
  assert.throws(() => verifyInitData(sign(fields), TOKEN, 3600, NOW + 7200), /устарели/);
});
