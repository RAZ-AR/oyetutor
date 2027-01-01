// Голос питомца считается прямо в функции: слова никуда не уходят и ничего не стоят. Модель Supertonic 3 говорит на всех языках приложения.
import sherpa from 'sherpa-onnx-node';
import { wavBase64 } from '../../public/audio.js';
import { pickLang } from '../../public/lang.js';
import { petId } from '../../public/pets.js';
import { creature } from './creature.js';

const D = new URL('../../voice/', import.meta.url).pathname, RATE = 24000;
// sid — диктор в модели, pitch — во сколько раз выше человека, tempo — скорость речи, bounce — живость интонации (меньше нуля ровнее, чем у человека).
const VOICES = { intro: { sid: 2, pitch: 1.25, tempo: 0.92 },
  gromych: { sid: 8, pitch: 0.94, tempo: 0.94 }, zhuzha: { sid: 2, pitch: 1.34, tempo: 1.12 }, pik: { sid: 4, pitch: 1.55, tempo: 1.1 },
  snezhok: { sid: 9, pitch: 1.3, tempo: 0.92, bounce: -0.15 }, mila: { sid: 2, pitch: 1.22, tempo: 0.92, bounce: -0.15 }, ugolek: { sid: 6, pitch: 1.2, tempo: 0.9, bounce: -0.15 },
  zefir: { sid: 7, pitch: 1.42, tempo: 0.94, bounce: -0.05 },
  tinto: { sid: 4, pitch: 1.36, tempo: 1.0, bounce: 0.1 },
  lila: { sid: 1, pitch: 1.34, tempo: 0.9, bounce: -0.1 },
  narrator: { sid: 0, pitch: 1, tempo: 0.95 } }; // читает историю и вопросы экзамена, только в записях
let tts;

/** Без тишины по краям и с одной громкостью у всех. */
function tidy(x) {
  let a = 0, b = x.length - 1;
  while (a < b && Math.abs(x[a]) < 0.012) a++;
  while (b > a && Math.abs(x[b]) < 0.012) b--;
  const y = x.slice(Math.max(0, a - 400), b + 900), rms = Math.sqrt(y.reduce((s, v) => s + v * v, 0) / y.length) || 1;
  return y.map((v) => Math.tanh((v * 0.143) / rms) * 0.92);
}

export function speak(text, pet, lang) {
  const { sid, pitch, tempo, bounce = 0.3 } = VOICES[petId(pet)] ?? VOICES.intro;
  tts ??= new sherpa.OfflineTts({
    model: { supertonic: { durationPredictor: D + 'duration_predictor.int8.onnx', textEncoder: D + 'text_encoder.int8.onnx', vectorEstimator: D + 'vector_estimator.int8.onnx', vocoder: D + 'vocoder.int8.onnx', ttsJson: D + 'tts.json', unicodeIndexer: D + 'unicode_indexer.bin', voiceStyle: D + 'voice.bin' }, numThreads: 1 },
    maxNumSentences: 1,
  });
  // Говорим медленнее во столько раз, во сколько потом поднимем: темп возвращается, а голос становится маленьким.
  const { samples, sampleRate } = tts.generate({ text, enableExternalBuffer: false, generationConfig: new sherpa.GenerationConfig({ sid, speed: tempo / pitch, numSteps: 5, silenceScale: 0.2, extra: { lang: pickLang([lang]) } }) });
  return Buffer.from(wavBase64(tidy(creature(samples, sampleRate, { pitch, bounce, out: RATE })), RATE), 'base64');
}
