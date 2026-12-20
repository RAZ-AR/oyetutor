import assert from 'node:assert/strict';
import { test } from 'node:test';

test('llmNode агента LiveKit отдаёт фразы движка', async () => {
  process.env.LLM_STUB = '1';
  process.env.OYE_ADULT_TESTER = '1';
  const { llm } = await import('@livekit/agents');
  const { EviaAgent } = await import('../src/livekit.ts');
  const agent = new EviaAgent();
  const ctx = llm.ChatContext.empty();
  ctx.addMessage({ role: 'assistant', content: 'Привет! Объяснишь?' });
  ctx.addMessage({ role: 'user', content: 'Давай про дроби' });
  const stream = await agent.llmNode(ctx);
  assert.ok(stream);
  let out = '';
  for await (const c of stream) out += c;
  assert.match(out, /1\/8 больше/);
  assert.ok(!out.includes('['), 'метка эмоции не попадает в речь');
});

test('без allow_minors агент не начинает разговор с ребёнком: голос и все роли заблокированы', async () => {
  const { minorsBlockers } = await import('../src/livekit.ts');
  const { loadModelsConfig } = await import('../src/llm/index.ts');
  const cfg = loadModelsConfig();
  assert.deepEqual(minorsBlockers(cfg), ['character', 'judge', 'leak_check', 'analyst', 'voice (STT/TTS)']);
  for (const r of Object.values(cfg.roles)) r.routes[0].allow_minors = true;
  cfg.voice.allow_minors = true;
  assert.deepEqual(minorsBlockers(cfg), []);
});
