// Heuristic visemes (Russian, English, French, Spanish, German) timed against the decoded speech envelope. No phoneme
// timings are available: the waveform supplies the clock, not the identity of sounds.
const FRAME = .01;
const smooth = (lo, hi, value) => {
  const x = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return x * x * (3 - 2 * x);
};
const REST = Object.freeze({ seal: 0, jaw: 0, round: 0, spread: 0, bite: 0, tongue: 0 });
const keys = Object.keys(REST);
const pose = (fields) => ({ ...REST, ...fields });
const shapes = {
  seal: [0.79, pose({ seal: 1 })],
  a: [1.47, pose({ jaw: .99 })],
  o: [1.48, pose({ jaw: .61, round: .89 })],
  u: [1.36, pose({ jaw: .34, round: 1 })],
  i: [1.4, pose({ jaw: .30, spread: 1 })],
  e: [1.4, pose({ jaw: .50, spread: .73 })],
  y: [1.26, pose({ jaw: .41, spread: .43 })],
  bite: [.9, pose({ jaw: .21, spread: .19, bite: .94 })],
  l: [.83, pose({ jaw: .43, spread: .13, tongue: .57 })],
  glide: [.57, pose({ jaw: .27, spread: .29 })],
  hiss: [.76, pose({ jaw: .24, spread: .34 })],
  other: [.66, pose({ jaw: .25, spread: .07 })],
};
const consonants = 'бвгджзйклмнпрстфхцчшщ';
const digitWords = ['ноль', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
const teens = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
const tens = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
const hundreds = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];
function numberWord(digits) {
  if (digits.length > 3 || /^0\d/.test(digits)) return [...digits].map((d) => digitWords[+d]).join(' ');
  const n = +digits, rest = n % 100;
  const last = rest >= 10 && rest < 20 ? teens[rest - 10] : [tens[Math.floor(rest / 10)], rest % 10 ? digitWords[rest % 10] : ''].join(' ');
  return n ? `${hundreds[Math.floor(n / 100)]} ${last}` : digitWords[0];
}

// Latin spelling → the letters below, as they sound. Only what changes the lips: rounded or spread vowels,
// silent letters, letters that close the lips in one language and not in another.
const SPELL = {
  en: [[/\bwh?/g, 'u'], [/tion/g, 'shn'], [/igh/g, 'ai'], [/ee|ea|ie/g, 'i'], [/oo|ou(?=[lt])/g, 'u'], [/ou|ow/g, 'ao'], [/ph/g, 'f'], [/kn/g, 'n'], [/(?<=[a-z]{2}[^aeiouy\s])e\b/g, ''], [/y\b/g, 'i']],
  fr: [[/eaux?|aux?/g, 'o'], [/ou/g, 'u'], [/oi/g, 'ua'], [/u(?=[^aeiou])/g, 'u'], [/ph/g, 'f'], [/qu/g, 'k'], [/[ae]n(?=[^aeiouyn]|$)|[ae]m(?=[bp])/g, 'a'], [/on(?=[^aeiouyn]|$)/g, 'o'], [/ai|ei/g, 'e'], [/(?<=[a-z]{2})(?:ent|es|e)\b/g, ''], [/(?<=[a-z]{2})[tdsxzp]\b/g, ''], [/h/g, '']],
  es: [[/qu/g, 'k'], [/gu(?=[ei])/g, 'g'], [/ll/g, 'j'], [/v/g, 'b'], [/h/g, ''], [/y\b/g, 'i']],
  de: [[/tsch|sch/g, 's'], [/ei|ai/g, 'ai'], [/eu|äu/g, 'oi'], [/ie/g, 'i'], [/[öü]/g, 'u'], [/v/g, 'f'], [/w/g, 'v'], [/ph/g, 'f'], [/h(?=[^aeiouäöü]|$)/g, '']],
};
function spell(text, lang) {
  for (const [from, to] of SPELL[lang] ?? []) text = text.replace(from, to);
  return lang === 'ru' ? text : text.replace(/[à-öø-ÿœßñ]/g, (c) => ({ œ: 'o', ß: 's', ø: 'o' })[c] ?? c.normalize('NFD')[0]);
}

function tokenize(text, lang) {
  const tokens = [];
  let weight = 0, previous = '', punctuation = 0;
  const push = (type, factor = 1) => {
    const [length, shape] = shapes[type];
    tokens.push({ start: weight, shape, punctuation, type });
    weight += length * factor;
    punctuation = 0;
  };
  // Other languages: a digit is worth about two syllables, that is enough for the lips.
  for (const c of spell(text.toLowerCase().normalize('NFC').replace(/\d+/g, (digits) => (lang === 'ru' ? ` ${numberWord(digits)} ` : 'ane'.repeat(digits.length))), lang)) {
    if (/[,.!?¡¿;:…—–]/.test(c)) { punctuation = Math.max(punctuation, /[.!?…]/.test(c) ? 1 : .64); previous = ''; continue; }
    if (/[ёюея]/.test(c) && (!previous || !consonants.includes(previous))) push('glide', .52);
    if (/[мбпmbp]/.test(c)) push('seal');
    else if (/[аяa]/.test(c)) push('a');
    else if (/[оёo]/.test(c)) push('o');
    else if (/[уюuw]/.test(c)) push('u');
    else if (/[иi]/.test(c)) push('i');
    else if (/[еэe]/.test(c)) push('e');
    else if (/[ыy]/.test(c)) push('y');
    else if (/[фвfv]/.test(c)) push('bite');
    else if (/[лl]/.test(c)) push('l');
    else if (/[йj]/.test(c)) push('glide');
    else if (/[зсжцчшщzs]/.test(c)) push('hiss');
    else if (/[а-яa-z]/.test(c) && !/[ьъ]/.test(c)) push('other');
    if (/[а-яёa-z]/.test(c)) previous = c;
    else if (/\s|-/.test(c)) previous = '';
  }
  // Only М/Б/П, Ф/В, Л and vowels are posed. Other consonants keep the shape of the
  // vowel they lead into (or come from): fewer, longer poses instead of chatter.
  const weak = (t) => t.type === 'other' || t.type === 'hiss' || t.type === 'glide';
  const own = tokens.map((t) => t.shape);
  tokens.forEach((t, i) => {
    if (!weak(t)) return;
    let j = i + 1;
    while (tokens[j] && weak(tokens[j]) && !tokens[j].punctuation) j++;
    let from = tokens[j] && !tokens[j].punctuation && !own[j].seal && tokens[j].type !== 'bite' ? own[j] : null;
    if (!from && i && !t.punctuation && !own[i - 1].seal) from = tokens[i - 1].shape;
    if (from) t.shape = { ...from, jaw: from.jaw * .74, tongue: 0 };
  });
  return { tokens, weight };
}

function waveform(buffer) {
  const { duration, sampleRate, numberOfChannels } = buffer ?? {};
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(sampleRate) || sampleRate < 100 || !numberOfChannels || typeof buffer.getChannelData !== 'function') return null;
  const channels = [];
  for (let ch = 0; ch < Math.min(2, numberOfChannels); ch++) channels.push(buffer.getChannelData(ch));
  const length = Math.min(Math.round(duration * sampleRate), ...channels.map((ch) => ch.length));
  if (!length) return null;
  const count = Math.ceil(length / sampleRate / FRAME), rms = new Float32Array(count);
  for (let frame = 0; frame < count; frame++) {
    const from = Math.round(frame * FRAME * sampleRate), to = Math.min(length, Math.round((frame + 1) * FRAME * sampleRate));
    // Take the louder channel, not a mono average (channels can cancel in phase).
    for (const channel of channels) {
      let energy = 0;
      for (let i = from; i < to; i++) energy += channel[i] * channel[i];
      rms[frame] = Math.max(rms[frame], Math.sqrt(energy / Math.max(1, to - from)));
    }
  }
  const ranked = rms.slice().sort();
  const peak = ranked[count - 1], typical = ranked[Math.floor((count - 1) * .90)];
  if (!Number.isFinite(peak) || peak < .0004) return null;
  const noise = ranked[Math.floor((count - 1) * .16)];
  const threshold = Math.max(.00012, typical * .058, Math.min(peak * .21, noise * 2.5));
  const voiced = Uint8Array.from(rms, (v) => v >= threshold);
  const runs = [];
  for (let i = 0; i < count;) {
    if (!voiced[i]) { i++; continue; }
    const start = i;
    while (i < count && voiced[i]) i++;
    if (i - start < 2) continue; // an isolated transient is not a syllable
    const last = runs[runs.length - 1];
    if (last && start - last.end <= 4) last.end = i; // include short closures within words
    else runs.push({ start, end: i });
  }
  if (!runs.length) return null;
  let voicedTime = 0;
  for (const run of runs) {
    run.start *= FRAME;
    run.end = Math.min(duration, run.end * FRAME);
    run.offset = voicedTime;
    voicedTime += run.end - run.start;
    run.limit = voicedTime;
  }
  return { runs, voicedTime, duration };
}

// First matching index. All queries are pure, so skipped frames or seeking can't
// accumulate drift. The caller supplies seconds from the audio playback clock.
function locate(items, predicate) {
  let lo = 0, hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (predicate(items[mid])) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * Build a stateless sampler over an AudioBuffer. Values are normalized weights
 * in [0,1]; all-zero weights mean rest during playback, null means unavailable
 * or outside playback. Pass elapsed playback seconds (e.g. context.currentTime
 * minus source start time), not time since the last animation frame.
 */
export function buildSpeechCues(text, audioBuffer, lang = 'ru') {
  const { tokens, weight } = tokenize(typeof text === 'string' ? text : '', lang);
  if (!tokens.length) return () => null;
  const wave = waveform(audioBuffer);
  if (!wave) return () => null;
  const { runs, voicedTime, duration } = wave;
  for (const token of tokens) {
    token.start *= voicedTime / weight;
    const run = runs[locate(runs, (r) => r.limit > token.start)] ?? runs[runs.length - 1];
    token.at = run.start + Math.max(0, token.start - run.offset);
  }
  return (timeSeconds) => {
    if (!Number.isFinite(timeSeconds) || timeSeconds < 0 || timeSeconds >= duration) return null;
    const time = timeSeconds;
    const ri = locate(runs, (run) => run.end > time);
    const run = runs[ri];
    if (!run || time < run.start) {
      const upcoming = run && tokens[locate(tokens, (token) => token.at >= run.start - 1e-7)];
      const lead = upcoming?.shape.seal && upcoming.at < run.start + .027
        ? smooth(upcoming.at - .058, upcoming.at, time) : 0;
      return lead ? { ...REST, seal: lead } : REST;
    }
    const cursor = run.offset + time - run.start;
    const index = Math.max(0, locate(tokens, (token) => token.start > cursor) - 1);
    const current = tokens[index], next = tokens[index + 1], previous = tokens[index - 1];
    const dt = time - current.at;
    const elapsed = cursor - current.start;
    const span = (next?.start ?? voicedTime) - current.start;
    const release = Math.min(.033, span * .27);
    const leave = Math.min(.041, span * .30);
    const previousMix = previous && dt < release && !current.shape.seal && !current.punctuation
      ? .48 * (1 - smooth(0, release, dt)) : 0;
    const nextMix = next && !next.punctuation && next.at <= run.end + 1e-7 && !next.shape.seal
      ? .48 * smooth(span - leave, span, elapsed) : 0;
    const anticipatorySeal = next?.shape.seal && !next.punctuation && next.at < run.end + .018
      ? smooth(next.at - Math.min(.055, span * .70), next.at, time) : 0;
    const hold = Math.min(.026, span * .34);
    const syllableSeal = current.shape.seal * (1 - smooth(Math.max(hold, span - .034), Math.max(hold + .001, span), elapsed) * (next ? .72 : 0));
    const gate = smooth(0, .028, time - run.start) * smooth(0, .047, run.end - time);
    // A comma or period slightly resets the mouth when audio has no real pause.
    // Never invent a long pause in continuous speech (e.g. abbreviations).
    const reset = current.punctuation ? 1 - current.punctuation * .57 * (1 - smooth(0, .032, dt)) : 1;
    const seal = Math.max(anticipatorySeal, syllableSeal) * smooth(0, .041, run.end - time);
    const ease = gate * reset * (1 - seal);
    const result = { ...REST, seal };
    for (const key of keys) if (key !== 'seal') {
      result[key] = ease * (current.shape[key] * (1 - previousMix - nextMix) +
        (previous?.shape[key] ?? 0) * previousMix + (next?.shape[key] ?? 0) * nextMix);
    }
    return result;
  };
}
