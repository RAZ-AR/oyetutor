import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLlm, loadModelsConfig, type Provider } from '../src/llm/index.ts';
import { demoHandler, stubProvider, type StubHandler } from '../src/llm/stub.ts';
import { EVIA } from '../src/engine/prompts.ts';
import { initState, loadBank } from '../src/engine/state.ts';
import { runTurn, type TurnEvent, type TurnResult } from '../src/engine/turn.ts';

const bank = loadBank();
const config = loadModelsConfig();
const llmWith = (providers: Record<string, Provider>, minors = false) => createLlm({ config, providers, minors });

async function run(handler: StubHandler, text = 'Объясни дроби') {
  const llm = llmWith({ anthropic: stubProvider(handler) });
  const gen = runTurn({ llm, bank, character: EVIA, state: initState(bank), history: [] }, text);
  const events: TurnEvent[] = [];
  let r = await gen.next();
  while (!r.done) (events.push(r.value), (r = await gen.next()));
  return { events, result: r.value as TurnResult };
}

test('обычный ход: судья, эмоция снята с текста, фразы по порядку', async () => {
  const { events, result } = await run(demoHandler);
  assert.equal(events[0].type, 'judge');
  const said = events.filter((e) => e.type === 'sentence');
  assert.ok(said.length >= 2);
  assert.ok(said.every((e) => e.type === 'sentence' && e.emotion === 'confused' && !e.text.startsWith('[')));
  assert.equal(result.state.current, 'fc-bigger-denominator');
  assert.equal(result.metrics.leaks, 0);
  assert.ok(result.metrics.firstSentenceMs !== null);
});

test('утечка в первой фразе — генерация заново; вторая утечка — безопасная заготовка', async () => {
  let calls = 0;
  const leakyOnce: StubHandler = (r, req, kind) =>
    kind === 'stream' ? (++calls === 1 ? '[delighted] Так 1/5 больше! Ура.' : '[confused] Ой, а почему?') : demoHandler(r, req, kind);
  const a = await run(leakyOnce);
  assert.equal(a.result.metrics.regenerated, true);
  assert.equal(a.result.spoken, 'Ой, а почему?');
  assert.ok(!a.result.spoken.includes('1/5 больше'));

  const alwaysLeaky: StubHandler = (r, req, kind) => (kind === 'stream' ? 'Одна пятая больше.' : demoHandler(r, req, kind));
  const b = await run(alwaysLeaky);
  assert.equal(b.result.metrics.leaks, 2);
  assert.ok(b.events.some((e) => e.type === 'sentence' && e.source === 'safe'));
});

test('утечка во второй фразе: первая уже сказана, остальное обрывается', async () => {
  const h: StubHandler = (r, req, kind) => (kind === 'stream' ? 'Хм, интересно. А 1/5 больше? И ещё.' : demoHandler(r, req, kind));
  const { result } = await run(h);
  assert.equal(result.spoken, 'Хм, интересно.');
});

test('подозрительную фразу проверяет модель leak_check', async () => {
  const h: StubHandler = (r, req, kind) =>
    kind === 'stream' ? 'Куски же мельче, наверное.' : /проверяешь фразу/.test(req.system) ? { leak: true } : demoHandler(r, req, kind);
  const { events } = await run(h);
  assert.ok(events.some((e) => e.type === 'leak' && e.by === 'model'));
});

test('судья упал — разговор продолжается без находок', async () => {
  const h: StubHandler = (r, req, kind) => {
    if (kind === 'json' && /судья/.test(req.system)) throw new Error('timeout');
    return demoHandler(r, req, kind);
  };
  const { events } = await run(h);
  assert.ok(events[0].type === 'judge' && events[0].error);
  assert.ok(events.some((e) => e.type === 'sentence'));
});

test('вывод судьи проверяется: чужие id и не-булевы поля отбрасываются', async () => {
  const h: StubHandler = (r, req, kind) =>
    kind === 'json' && /судья/.test(req.system) ? { resolved: ['evil', 42], wellbeing: 'yes', asks_answer: true } : demoHandler(r, req, kind);
  const { events } = await run(h);
  assert.ok(events[0].type === 'judge');
  if (events[0].type === 'judge') {
    assert.deepEqual(events[0].judge.resolved, []);
    assert.equal(events[0].judge.wellbeing, false);
    assert.equal(events[0].move, 'decline_answer');
  }
});

test('allow_minors: без разрешённого вендора разговор с ребёнком не запускается', async () => {
  const llm = llmWith({ anthropic: stubProvider(demoHandler) }, true);
  await assert.rejects(llm.complete('character', { system: '', messages: [{ role: 'user', content: 'hi' }] }), /allow_minors/);
});

test('запасной маршрут берётся, если основной упал до первого куска', async () => {
  const cfg = structuredClone(config);
  cfg.roles.character.routes = [
    { provider: 'broken', model: 'x', allow_minors: false },
    { provider: 'ok', model: 'y', allow_minors: false },
  ];
  const broken: Provider = { async *stream() { throw new Error('down'); }, async json() { throw new Error('down'); } };
  const llm = createLlm({ config: cfg, providers: { broken, ok: stubProvider(() => 'Привет') }, minors: false });
  assert.equal(await llm.complete('character', { system: '', messages: [] }), 'Привет');
});

test('модель персонажа упала — безопасная заготовка вместо обрыва', async () => {
  const h: StubHandler = (r, req, kind) => {
    if (kind === 'stream') throw new Error('provider down');
    return demoHandler(r, req, kind);
  };
  const { result, events } = await run(h);
  assert.ok(events.some((e) => e.type === 'sentence' && e.source === 'safe'));
  assert.equal(result.state.current, 'fc-bigger-denominator');
});

test('событие судьи несёт новое состояние до речи (на случай перебивания)', async () => {
  const { events } = await run(demoHandler);
  assert.ok(events[0].type === 'judge' && events[0].state.current === 'fc-bigger-denominator');
});

test('ответ, разрезанный на две фразы, ловится по склейке', async () => {
  const h: StubHandler = (r, req, kind) => (kind === 'stream' ? 'Хм, одна пятая… Больше! Точно.' : demoHandler(r, req, kind));
  const { result } = await run(h);
  assert.ok(!/больше/i.test(result.spoken), result.spoken);
});
