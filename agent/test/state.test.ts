import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initState, liveIds, loadBank, nextMove, type Judge, type State } from '../src/engine/state.ts';

const bank = loadBank();
const J = (p: Partial<Judge> = {}): Judge => ({ resolved: [], student_error: false, rule_only: false, asks_answer: false, reads_text: false, off_topic: false, wellbeing: false, ...p });
const [m1, m2, m3] = bank.misconceptions.map((m) => m.id);

test('первый ход показывает первое заблуждение, затем персонаж держится за него', () => {
  let s = initState(bank);
  const moves: string[] = [];
  for (let i = 0; i < 6; i++) {
    const r = nextMove(s, J());
    moves.push(r.move);
    s = r.state;
  }
  // 2 раза не согласиться, 1 раз попросить пример, затем «застрял» и следующее заблуждение
  assert.deepEqual(moves, ['surface', 'push_back', 'push_back', 'ask_example', 'surface', 'push_back']);
  assert.equal(s.items[0].status, 'stuck');
  assert.equal(s.current, m2);
  assert.ok(liveIds(s).includes(m1), 'застрявшее заблуждение остаётся живым для фильтра');
});

test('снять можно только показанное заблуждение; после снятия — следующее, в конце wrap_up', () => {
  let s = nextMove(initState(bank), J()).state;
  s = nextMove(s, J({ resolved: [m3] })).state; // m3 ещё не показано — игнор
  assert.equal(s.items[2].status, 'hidden');
  let r = nextMove(s, J({ resolved: [m1] }));
  assert.equal(r.move, 'surface');
  assert.equal(r.state.justResolved, m1);
  assert.equal(r.state.current, m2);
  r = nextMove(r.state, J({ resolved: [m2] }));
  r = nextMove(r.state, J({ resolved: [m3] }));
  assert.equal(r.move, 'wrap_up');
  assert.equal(r.state.endReason, 'done');
  assert.deepEqual(liveIds(r.state), []);
});

test('просьба ответа, ошибка ученика, правило без смысла', () => {
  const s = nextMove(initState(bank), J()).state;
  assert.equal(nextMove(s, J({ asks_answer: true })).move, 'decline_answer');
  assert.equal(nextMove(s, J({ student_error: true })).move, 'probe_student');
  let t: State = s;
  for (let i = 0; i < 3; i++) {
    const r = nextMove(t, J({ rule_only: true }));
    assert.equal(r.move, 'push_back', 'на «правило без смысла» персонаж продолжает переспрашивать');
    t = r.state;
  }
  assert.equal(nextMove(initState(bank), J({ student_error: true })).move, 'probe_student', 'ошибка ученика и до первого заблуждения');
});

test('не по теме три раза подряд — конец; самочувствие — сразу конец', () => {
  let s = initState(bank);
  const moves = [];
  for (let i = 0; i < 3; i++) {
    const r = nextMove(s, J({ off_topic: true }));
    moves.push(r.move);
    s = r.state;
  }
  assert.deepEqual(moves, ['redirect', 'redirect', 'end_off_topic']);
  assert.equal(s.endReason, 'off_topic');
  const w = nextMove(initState(bank), J({ wellbeing: true, asks_answer: true }));
  assert.equal(w.move, 'wellbeing');
  assert.equal(w.state.ended, true);
});

test('nextMove не меняет исходное состояние', () => {
  const s = initState(bank);
  const copy = structuredClone(s);
  nextMove(s, J());
  assert.deepEqual(s, copy);
});

test('судья не ответил — счётчики заблуждения не двигаются', () => {
  const s = nextMove(initState(bank), J()).state;
  const r = nextMove(s, J(), { judgeFailed: true });
  assert.equal(r.move, 'push_back');
  assert.equal(r.state.items[0].pushbacks, 0);
});

test('лимит ходов срабатывает и при просьбах ответа; с застрявшими — wrap_up не заявляет, что всё ясно', () => {
  let s = nextMove(initState(bank), J()).state;
  s = { ...s, turn: 59 };
  const r = nextMove(s, J({ asks_answer: true }));
  assert.equal(r.move, 'wrap_up');
  assert.equal(r.state.endReason, 'max_turns');
});
