// Голос питомца считается прямо в функции: слова никуда не уходят и ничего не стоят.
import sherpa from 'sherpa-onnx-node';
import { wavBase64 } from '../../public/audio.js';
import { petId } from '../../public/pets.js';

const DIR = new URL('../../voice/', import.meta.url).pathname;
// У каждого питомца своя высота и темп: одним голосом говорят три разных зверя.
const VOICES = { frost: { pitch: 0.98, tempo: 0.93 }, puff: { pitch: 1.16, tempo: 0.86 }, ears: { pitch: 1.42, tempo: 1.04 } };
let tts;

export function speak(text, pet) {
  const { pitch, tempo } = VOICES[petId(pet)] ?? VOICES.puff;
  tts ??= new sherpa.OfflineTts({
    model: { vits: { model: DIR + 'ru_RU-irina-medium.onnx', tokens: DIR + 'tokens.txt', dataDir: DIR + 'espeak-ng-data' }, numThreads: 1 },
  });
  const { samples, sampleRate } = tts.generate({ text, sid: 0, speed: tempo / pitch });
  // Частота в заголовке больше настоящей: голос звучит выше, а темп возвращает speed.
  return Buffer.from(wavBase64(samples, Math.round(sampleRate * pitch)), 'base64');
}
