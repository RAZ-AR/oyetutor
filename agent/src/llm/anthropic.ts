import Anthropic from '@anthropic-ai/sdk';
import type { Provider, Req, Route } from './index.ts';

// Ключ — только из окружения сервера (ANTHROPIC_API_KEY), никогда из клиента.
export function anthropicProvider(client = new Anthropic()): Provider {
  const base = (route: Route, req: Req) => ({
    ...route.params,
    model: route.model,
    max_tokens: req.maxTokens ?? 400,
    // Стабильный системный промпт кэшируется: быстрее первый токен и дешевле.
    system: [{ type: 'text' as const, text: req.system, cache_control: { type: 'ephemeral' as const } }],
    messages: req.messages,
  });

  return {
    async *stream(route, req, signal) {
      const stream = client.messages.stream(base(route, req) as Anthropic.MessageCreateParamsStreaming, { signal });
      for await (const ev of stream) {
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') yield ev.delta.text;
      }
    },

    async json(route, req, schema, signal) {
      const params = base(route, req) as Anthropic.MessageCreateParamsNonStreaming;
      const res = await client.messages.create(
        {
          ...params,
          output_config: {
            ...(route.params?.output_config as object),
            format: { type: 'json_schema', schema: schema as Record<string, unknown> },
          },
        },
        { signal },
      );
      if (res.stop_reason === 'refusal') throw new Error(`Модель отказалась (${route.model})`);
      const text = res.content.find((b) => b.type === 'text');
      if (!text || text.type !== 'text') throw new Error('Пустой ответ модели');
      return JSON.parse(text.text);
    },
  };
}
