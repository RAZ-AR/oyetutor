// Сборка слоя моделей: настоящий Anthropic при ANTHROPIC_API_KEY, иначе заглушка.
import { anthropicProvider } from './llm/anthropic.ts';
import { createLlm, loadModelsConfig, type Provider } from './llm/index.ts';
import { demoHandler, stubProvider } from './llm/stub.ts';

export function setupLlm(opts: { minors: boolean; stubDelays?: { firstMs: number; chunkMs: number; jsonMs: number } }) {
  const config = loadModelsConfig();
  const real = !!process.env.ANTHROPIC_API_KEY && process.env.LLM_STUB !== '1';
  const stub = stubProvider(demoHandler, opts.stubDelays);
  // В режиме заглушки все роли идут в неё, но правило allow_minors остаётся в силе.
  const providers: Record<string, Provider> = real ? { anthropic: anthropicProvider() } : { anthropic: stub };
  return { llm: createLlm({ config, providers, minors: opts.minors }), real, config };
}
