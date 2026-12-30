import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELDS, POSES, speechPose } from '../public/face-acting.js';

const at = (pose, field) => pose[FIELDS.indexOf(field)];
const cue = (fields) => ({ seal: 0, jaw: 0, round: 0, spread: 0, bite: 0, tongue: 0, ...fields });

test('у каждой позы заполнены все поля', () => {
  for (const [name, p] of Object.entries(POSES)) assert.ok(p.length === FIELDS.length && p.every(Number.isFinite), name);
});

test('силуэты различаются, а не только раскрытие', () => {
  assert.ok(at(POSES.laugh, 'w') > 2.5 * at(POSES.smallO, 'w'));
  assert.ok(at(POSES.laugh, 'bend') > 0 && at(POSES.gasp, 'bend') < 0);
  assert.equal(at(POSES.smallO, 'tu'), 0);
});

test('речь: побеждает одна поза, молчание возвращает рот характера', () => {
  assert.equal(speechPose(cue(), POSES.grump), POSES.grump);
  assert.ok(at(speechPose(cue({ seal: 1 }), POSES.grump), 'dn') < .01);
  assert.ok(at(speechPose(cue({ jaw: .99 }), POSES.rest), 'dn') > .5);
  assert.ok(at(speechPose(cue({ jaw: .34, round: 1 }), POSES.rest), 'w') < .4);
  assert.ok(at(speechPose(cue({ jaw: .3, spread: 1 }), POSES.rest), 'w') > .95);
});
