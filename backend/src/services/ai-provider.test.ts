import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { AiService } from './ai.service';
import { createAiProvider, GeminiAiProvider } from './ai-provider';

test('Gemini is the default provider and can be selected explicitly', () => {
  assert.equal(createAiProvider().name, 'gemini');
  assert.ok(createAiProvider('gemini') instanceof GeminiAiProvider);
});

test('Gemini provider delegates structured generation to the existing AI service contract', async () => {
  const original = AiService.generateStructured;
  let received: unknown[] = [];
  (AiService as any).generateStructured = async (...args: unknown[]) => {
    received = args;
    return { data: { ok: true }, provider: 'Google Gemini', model: 'test-model' };
  };
  try {
    const schema = z.object({ ok: z.boolean() });
    const provider = new GeminiAiProvider();
    const result = await provider.generateStructured({
      schema, instruction: 'return JSON', input: 'source', task: 'test', maxOutputTokens: 128
    });
    assert.deepEqual(result, { data: { ok: true }, provider: 'Google Gemini', model: 'test-model' });
    assert.equal(received[0], schema);
    assert.equal(received[3], 'test');
  } finally {
    (AiService as any).generateStructured = original;
  }
});

test('provider factory rejects unregistered provider names', () => {
  assert.throws(() => createAiProvider('unknown-provider'), /Unsupported AI provider/);
});
