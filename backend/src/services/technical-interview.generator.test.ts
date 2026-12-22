import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateTechnicalFallback, generateTechnicalQuestions, technicalInterviewOutputSchema } from './technical-interview.generator';

test('offline technical interview fallback always returns two project and three core questions with rubrics', () => {
  const questions = generateTechnicalFallback({ projects: [{ title: 'Ödeme Platformu', technologies: ['Node.js', 'PostgreSQL'] }], skills: [{ name: 'TypeScript' }] }, 'Backend Mühendisi', 'Ödeme servisleri');
  assert.equal(questions.length, 5);
  assert.equal(questions.filter(question => question.category === 'CV_PROJECT_DEEP_DIVE').length, 2);
  assert.equal(questions.filter(question => question.category === 'CORE_SOFTWARE_ENGINEERING').length, 3);
  assert.ok(questions.every(question => question.expected_key_points.length === 3));
  assert.match(questions[0].question, /Ödeme Platformu/);
});

test('Colab receives the documented payload and its structured questions are validated', async () => {
  const previous = process.env.COLAB_API_URL;
  const previousCustom = process.env.CUSTOM_VLM_URL;
  process.env.COLAB_API_URL = 'https://colab.example';
  delete process.env.CUSTOM_VLM_URL;
  const questions = generateTechnicalFallback({}, 'Backend', 'API');
  const oldFetch = globalThis.fetch;
  let url = '';
  let body: any;
  let headers: any;
  globalThis.fetch = (async (input: any, init: any) => { url = String(input); body = JSON.parse(init.body); headers = init.headers; return { ok: true, json: async () => ({ questions }) } as Response; }) as any;
  try {
    const result = await generateTechnicalQuestions({ summary: 'CV' }, 'Backend', 'API');
    assert.equal(url, 'https://colab.example/generate-interview');
    assert.deepEqual(body, { cv_json: { summary: 'CV' }, job_title: 'Backend', job_description: 'API', language: 'tr' });
    assert.equal(new Headers(headers).get('ngrok-skip-browser-warning'), 'true');
    assert.equal(result.provider, 'Colab');
    assert.equal(technicalInterviewOutputSchema.safeParse({ questions: result.questions }).success, true);
  } finally {
    globalThis.fetch = oldFetch;
    if (previous === undefined) delete process.env.COLAB_API_URL; else process.env.COLAB_API_URL = previous;
    if (previousCustom === undefined) delete process.env.CUSTOM_VLM_URL; else process.env.CUSTOM_VLM_URL = previousCustom;
  }
});

test('unavailable Colab falls back locally without external AI credentials', async () => {
  const previous = process.env.COLAB_API_URL;
  process.env.COLAB_API_URL = 'https://offline.invalid';
  const oldFetch = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error('offline'); }) as any;
  try {
    const result = await generateTechnicalQuestions({ projects: [{ title: 'Arama Sistemi' }] }, 'Backend', 'Arama');
    assert.equal(result.provider, 'Local technical templates');
    assert.equal(result.questions.length, 5);
  } finally {
    globalThis.fetch = oldFetch;
    if (previous === undefined) delete process.env.COLAB_API_URL; else process.env.COLAB_API_URL = previous;
  }
});

test('empty COLAB_API_URL automatically falls back to CUSTOM_VLM_URL', async () => {
  const prevColab = process.env.COLAB_API_URL;
  const prevCustom = process.env.CUSTOM_VLM_URL;
  process.env.COLAB_API_URL = '';
  process.env.CUSTOM_VLM_URL = 'https://custom-vlm.example/';
  const questions = generateTechnicalFallback({}, 'Backend', 'API');
  const oldFetch = globalThis.fetch;
  let url = '';
  globalThis.fetch = (async (input: any) => { url = String(input); return { ok: true, json: async () => ({ questions }) } as Response; }) as any;
  try {
    const result = await generateTechnicalQuestions({ summary: 'CV' }, 'Backend', 'API');
    assert.equal(url, 'https://custom-vlm.example/generate-interview');
    assert.equal(result.provider, 'Colab');
  } finally {
    globalThis.fetch = oldFetch;
    if (prevColab === undefined) delete process.env.COLAB_API_URL; else process.env.COLAB_API_URL = prevColab;
    if (prevCustom === undefined) delete process.env.CUSTOM_VLM_URL; else process.env.CUSTOM_VLM_URL = prevCustom;
  }
});
