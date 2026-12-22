// Голос питомца считается прямо в функции: слова никуда не уходят и ничего не стоят.
import sherpa from 'sherpa-onnx-node';
import { wavBase64 } from '../../public/audio.js';

const DIR = new URL('../../voice/', import.meta.url).pathname;
let tts;

export function speak(text) {
  tts ??= new sherpa.OfflineTts({
    model: { vits: { model: DIR + 'ru_RU-irina-medium.onnx', tokens: DIR + 'tokens.txt', dataDir: DIR + 'espeak-ng-data' }, numThreads: 1 },
  });
  const { samples, sampleRate } = tts.generate({ text, sid: 0, speed: 0.85 });
  // Проигрываем в 1,25 раза быстрее: взрослый голос становится маленьким зверьком.
  return Buffer.from(wavBase64(samples, Math.round(sampleRate * 1.25)), 'base64');
}
