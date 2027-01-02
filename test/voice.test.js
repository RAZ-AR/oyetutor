// Настоящий голос. Нужна папка voice (npm run build), без неё проверка пропускается; в сборке Vercel она есть.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { PETS } from '../api/_lib/look.js';

test('голос: каждый питомец произносит фразу вслух, у всех звук нормальной громкости и длины', { skip: !existsSync(new URL('../voice/duration_predictor.int8.onnx', import.meta.url)) && 'нет папки voice' }, async () => {
  const { speak } = await import('../api/_lib/voice.js');
  for (const pet of PETS) {
    const wav = Buffer.from(speak('Привет! Листья зелёные.', pet, 'ru')), n = (wav.length - 44) / 2, rate = wav.readUInt32LE(24); let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(wav.readInt16LE(44 + i * 2)));
    assert.equal(wav.subarray(0, 4).toString(), 'RIFF', pet); assert.ok(n / rate > .8 && n / rate < 8, `${pet}: ${n / rate} с`); assert.ok(peak > 3000, `${pet}: тихо, ${peak}`);
  }
});
