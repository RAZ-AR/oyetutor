import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSpeechCues } from '../public/speech-cues.js';

const ZERO = { seal: 0, jaw: 0, round: 0, spread: 0, bite: 0, tongue: 0 };
const sampleRate = 8000;
function buffer(duration, runs = [[0, duration]], { level = .22, noise = 0, stereo = false } = {}) {
  const length = Math.round(duration * sampleRate);
  const samples = Float32Array.from({ length }, (_, i) => {
    const t = i / sampleRate, wave = Math.sin(2 * Math.PI * t * 320);
    return wave * (runs.some(([a, b]) => a <= t && t < b) ? level : noise);
  });
  const opposite = stereo ? samples.map((x) => -x) : null;
  return { duration, length, numberOfChannels: stereo ? 2 : 1, sampleRate, getChannelData: (ch) => ch ? opposite : samples };
}
const sampler = (text, duration = .6) => buildSpeechCues(text, buffer(duration));

test('Russian vowel shapes are distinct and ё/ю keep their rounded vowel', () => {
  for (const char of ['а', 'я', 'А']) assert.ok(sampler(char)(.41).jaw > .9, char);
  for (const char of ['о', 'у', 'ё', 'ю']) assert.ok(sampler(char)(.41).round > .8, char);
  assert.ok(sampler('о')(.41).jaw > sampler('у')(.41).jaw);
  for (const char of ['и', 'е']) assert.ok(sampler(char)(.41).spread > .65, char);
});

test('bilabials seal before the vowel; Ф/В show teeth and Л gives a small tongue cue', () => {
  for (const char of ['м', 'б', 'п']) {
    const cue = sampler(`${char}а`);
    assert.ok(cue(.09).seal > .95 && cue(.09).jaw < .03, char);
    assert.ok(cue(.44).jaw > .9 && cue(.44).seal < .01, char);
  }
  for (const char of ['ф', 'в']) assert.ok(sampler(`${char}а`)(.10).bite > .8, char);
  const cue = sampler('ла');
  assert.ok(cue(.10).tongue > .45);
  assert.ok(cue(.43).tongue < .05);
});

test('next bilabial anticipates its acoustic time but returns to the next vowel', () => {
  const cue = sampler('ама', 1);
  assert.ok(cue(.32).jaw > .9);
  assert.ok(cue(.38).seal > .45 && cue(.38).jaw < .55);
  assert.ok(cue(.44).seal > .95);
  assert.ok(cue(.65).jaw > .9 && cue(.65).seal === 0);
});

test('voiced clock removes padding and long pauses, including after punctuation', () => {
  const cue = buildSpeechCues('а, о!', buffer(1.43, [[.20, .41], [.93, 1.16]], { noise: .0008 }));
  assert.deepEqual(cue(.03), ZERO);
  assert.ok(cue(.29).jaw > .9 && cue(.29).round < .06);
  assert.deepEqual(cue(.60), ZERO);
  assert.ok(cue(1.06).round > .8);
  assert.deepEqual(cue(1.27), ZERO);
  assert.equal(cue(1.43), null);
  assert.equal(cue(-.01), null);
});

test('leading seal can prepare in a short window before audible speech', () => {
  const cue = buildSpeechCues('па', buffer(.92, [[.25, .72]]));
  assert.deepEqual(cue(.15), ZERO);
  assert.ok(cue(.23).seal > .6);
  assert.ok(cue(.28).seal > .9 && cue(.28).jaw === 0);
  assert.ok(cue(.57).jaw > .9);
});

test('punctuation gently rearticulates without inserting a long invented pause', () => {
  const plain = sampler('аа', 1), comma = sampler('а, а', 1);
  assert.ok(plain(.5).jaw > .9);
  assert.ok(comma(.5).jaw < plain(.5).jaw - .26);
  assert.ok(comma(.55).jaw > .9);
});

test('quiet playback and opposite-phase stereo preserve ordering; sampling has no mutable cursor', () => {
  const cue = buildSpeechCues('ПАУ', buffer(.8, [[0, .8]], { level: .008, stereo: true }));
  assert.ok(cue(.08).seal > .9);
  assert.ok(cue(.4).jaw > .9);
  const ending = cue(.65);
  assert.ok(ending.round > .9);
  assert.ok(cue(.1).seal > .9);
  assert.deepEqual(cue(.65), ending);
  for (let t = 0; t < .8; t += .003) {
    assert.deepEqual(Object.keys(cue(t)), Object.keys(ZERO));
    assert.ok(Object.values(cue(t)).every((v) => Number.isFinite(v) && v >= 0 && v <= 1));
  }
});

test('text with common numbers keeps a cue timeline; unusable input gives null', () => {
  const decoded = buffer(.6), digits = buildSpeechCues('12', decoded), spelled = buildSpeechCues('двенадцать', decoded);
  for (const t of [.05, .21, .43]) assert.deepEqual(digits(t), spelled(t));
  assert.equal(buildSpeechCues('…!', decoded)(.3), null);
  assert.equal(buildSpeechCues('ма', buffer(.6, []))(.3), null);
  assert.equal(buildSpeechCues('ма', buffer(.6, [[.15, .154]]))(.15), null);
  assert.equal(buildSpeechCues('ма', undefined)(.3), null);
  assert.equal(buildSpeechCues('ма', decoded)(NaN), null);
});

test('new languages: accents, silent letters and lip-closing letters follow the sound', () => {
  const at = (text, lang, t = .1) => buildSpeechCues(text, buffer(.6), lang)(t);
  assert.ok(at('é', 'fr', .3).spread > .6);
  assert.ok(at('eau', 'fr', .3).round > .8 && at('eau', 'fr', .3).jaw > .5);
  assert.ok(at('ü', 'de', .3).round > .9);
  assert.ok(at('va', 'es').seal > .9, 'испанское v смыкает губы');
  assert.ok(at('wa', 'de').bite > .8, 'немецкое w звучит как в');
  assert.ok(at('va', 'en').bite > .8);
  assert.equal(at('ñ', 'es', .3).seal, 0);
});
