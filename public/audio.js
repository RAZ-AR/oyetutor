// Запись голоса в WAV 16 кГц и проигрывание ответа с метками для губ.
import { buildSpeechCues } from './speech-cues.js';
let ctx;
/** Вызывать из нажатия: иначе iOS не даст звук. */
export function unlock() {
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') ctx.resume();
}

/** Короткие звуки игр: тихие и мягкие. До первого нажатия молчат. */
export function sfx(kind) {
  if (ctx?.state !== 'running') return;
  const [from, to, len, vol, type] = { pop: [720, 1500, .07, .10, 'sine'], boing: [210, 420, .20, .12, 'triangle'], pat: [170, 90, .09, .10, 'sine'], throw: [320, 560, .14, .05, 'sine'], catch: [520, 780, .12, .09, 'triangle'] }[kind], t = ctx.currentTime, o = new OscillatorNode(ctx, { type, frequency: from }), g = new GainNode(ctx, { gain: 0 });
  o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
}

const loudness = (an, buf) => { an.getFloatTimeDomainData(buf); return Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length); };

function meter(node, onLevel) {
  const an = new AnalyserNode(ctx, { fftSize: 512 }), buf = new Float32Array(an.fftSize);
  node.connect(an);
  let id;
  const tick = () => {
    onLevel(Math.min(1, loudness(an, buf) * 5));
    id = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(id);
}

export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

/** Начинает запись. stop() → base64 WAV или null, если запись пустая. */
export async function record(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const micOff = () => stream.getTracks().forEach((t) => t.stop());
  let rec, stopMeter;
  const chunks = [];
  try {
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start();
    stopMeter = meter(ctx.createMediaStreamSource(stream), onLevel);
  } catch (e) {
    micOff();
    throw e;
  }
  return {
    async stop() {
      await new Promise((r) => { rec.onstop = r; rec.state === 'inactive' ? r() : rec.stop(); });
      stopMeter();
      micOff();
      const raw = await new Blob(chunks, { type: rec.mimeType }).arrayBuffer();
      if (!raw.byteLength) return null;
      const audio = await ctx.decodeAudioData(raw);
      if (audio.duration < 0.4) return null;
      const off = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
      const src = new AudioBufferSourceNode(off, { buffer: audio });
      src.connect(off.destination);
      src.start();
      return wavBase64((await off.startRendering()).getChannelData(0));
    },
  };
}

export function wavBase64(pcm, rate = 16000) {
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  pcm.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  const bytes = new Uint8Array(v.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

let playing, stops = 0;
export function stopPlaying() { stops++; playing?.(); }
const STUCK_MS = 3000;

/**
 * Проигрывает ответ, промис завершается в конце или после stopPlaying().
 * onStart получает всё для губ: { cues, duration, level(), time() }. Звук начинается чуть позже, чтобы питомец успел открыть рот.
 */
export async function play(arrayBuffer, text, onStart, lang = 'ru') {
  const before = stops, buffer = await ctx.decodeAudioData(arrayBuffer);
  if (stops !== before) return; // остановили, пока звук раскодировался
  const src = new AudioBufferSourceNode(ctx, { buffer }), an = new AnalyserNode(ctx, { fftSize: 512 }), buf = new Float32Array(an.fftSize);
  src.connect(ctx.destination);
  src.connect(an);
  let finish, frozen = 0;
  const ended = new Promise((resolve) => { src.onended = finish = resolve; });
  // Телефон может приостановить звук (звонок, свёрнутое приложение), и тогда onended не придёт никогда.
  const guard = setInterval(() => {
    if (ctx.state === 'running' || document.hidden) return void (frozen = 0);
    ctx.resume().catch(() => {});
    if ((frozen += 500) >= STUCK_MS) stop();
  }, 500);
  const stop = () => { src.stop(); finish(); };
  const start = ctx.currentTime + 0.3;
  playing = stop;
  src.start(start);
  onStart({ cues: buildSpeechCues(text, buffer, lang), duration: buffer.duration, level: () => Math.min(1, loudness(an, buf) * 4), time: () => ctx.currentTime - start - (ctx.outputLatency || 0) });
  await ended;
  clearInterval(guard);
  src.disconnect();
  if (playing === stop) playing = null;
}
