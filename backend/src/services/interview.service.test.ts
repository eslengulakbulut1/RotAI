import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../config/prisma';
import { AiService } from './ai.service';
import { InterviewService, interviewQuestionsSchema } from './interview.service';
import { MatchService } from './match.service';
import { JobAgentService } from './job-agent.service';

const cv = { summary: 'Backend geliştirici', skills: [{ name: 'TypeScript', standardizedName: 'typescript', category: 'technical', evidenceText: 'API geliştirdi', confidence: 0.9 }], experiences: [], educations: [], projects: [], certificates: [], scoreBreakdown: { sectionCompleteness: 80, detailClarity: 80, evidenceSupport: 80, achievementClarity: 80, organization: 80 }, scoreRationale: 'Kanıta dayalı', strengths: [], weaknesses: [], recommendations: [], overallScore: 80 };
const questions = [
  { id: 'p1', category: 'CV_PROJECT_DEEP_DIVE', topic: 'Proje 1', difficulty: 'Hard', question: 'Bu projede ölçeklenebilirlik darboğazını nasıl ölçüp çözer ve sonucu hangi metriklerle doğrularsınız?', expected_key_points: ['Metrik analizi', 'Mimari gerekçe', 'Ölçülebilir doğrulama'] },
  { id: 'p2', category: 'CV_PROJECT_DEEP_DIVE', topic: 'Proje 2', difficulty: 'Hard', question: 'Teknoloji seçiminizi hangi gereksinimlerle gerekçelendirdiniz ve hangi alternatifi neden elemiştiniz?', expected_key_points: ['Gereksinimler', 'Alternatifler', 'Geri dönüş planı'] },
  ...['Concurrency senaryosu', 'Veritabanı indeksi', 'Dağıtık cache'].map((topic, index) => ({ id: `c${index}`, category: 'CORE_SOFTWARE_ENGINEERING', topic, difficulty: 'Medium-Hard', question: `${topic} için üretim ölçeğinde güvenilir tasarımı nasıl kurar, hata senaryolarını nasıl test edersiniz?`, expected_key_points: ['Invariant analizi', 'Arıza kontrolü', 'Test ve metrik'] }))
] as any[];
function replace(target: any, key: string, value: any) { const original = target[key]; target[key] = value; return () => { target[key] = original; }; }

function mocks(run: () => Promise<void>, opts: { owned?: boolean; aiError?: boolean; customUrl?: string; status?: string } = {}) {
  const restore: Array<() => void> = [];
  const previousCustomVlmUrl = process.env.CUSTOM_VLM_URL;
  const previousColabUrl = process.env.COLAB_API_URL;
  process.env.CUSTOM_VLM_URL = opts.customUrl || '';
  process.env.COLAB_API_URL = opts.customUrl || '';
  restore.push(() => {
    if (previousCustomVlmUrl === undefined) delete process.env.CUSTOM_VLM_URL; else process.env.CUSTOM_VLM_URL = previousCustomVlmUrl;
    if (previousColabUrl === undefined) delete process.env.COLAB_API_URL; else process.env.COLAB_API_URL = previousColabUrl;
  });
  const application = { id: 'app-1', userId: 'candidate-1', jobId: 'job-1', status: opts.status || 'INTERVIEW', job: { id: 'job-1', title: 'Backend', description: 'TypeScript', jobSkills: [] }, user: { cvs: [{ id: 'cv-1', uploadedAt: new Date(), aiAnalyses: [{ id: 'analysis-1', rawResponse: cv }] }] } };
  restore.push(replace(prisma.application as any, 'findFirst', async () => opts.owned === false ? null : application));
  restore.push(replace(MatchService, 'getEmployerJobCandidates', async () => [{ applicationId: 'app-1', analysis: { score: 80, missingSkills: [{ name: 'SQL', importance: 'HIGH' }] } }]));
  restore.push(replace(AiService, 'generateStructured', async () => { if (opts.aiError) throw new Error('Gemini timeout'); return { data: { questions }, provider: 'Google Gemini', model: 'test-model' }; }));
  return run().finally(() => restore.reverse().forEach(fn => fn()));
}

function mockInviteTransaction(restoreList: Array<() => void>, onCreate?: (args: any) => void) {
  restoreList.push(replace(prisma as any, '$transaction', async (callback: any) => callback({
    application: { update: async ({ data }: any) => ({ status: data.status }) },
    notification: { create: async ({ data }: any) => data },
    interviewSession: { create: async (args: any) => {
    onCreate?.(args);
    return { id: 'session-1', applicationId: args.data.applicationId, status: args.data.status, invitedAt: new Date(), deadlineAt: args.data.deadlineAt, timeLimitSeconds: args.data.timeLimitSeconds, questions: args.data.questions.create.map((question: any, position: number) => ({ ...question, id: `q-${position}`, position })) };
  } } })));
}

test('invite rejects applications outside employer ownership before AI generation', async () => mocks(async () => {
  await assert.rejects(InterviewService.createInvite('other-employer', 'app-1', {}), (error: any) => error.statusCode === 404);
}, { owned: false }));

test('invite creation persists session and all questions in one transaction', async () => mocks(async () => {
  let transactionCalls = 0;
  let saved: any;
  let invitationNotification: any;
  const restore = replace(prisma as any, '$transaction', async (callback: any) => { transactionCalls++; return callback({
    application: { update: async ({ data }: any) => ({ status: data.status }) },
    notification: { create: async ({ data }: any) => { invitationNotification = data; return data; } },
    interviewSession: { create: async ({ data, include }: any) => { saved = { ...data, include }; return { id: 'session-1', applicationId: data.applicationId, status: data.status, invitedAt: new Date(), deadlineAt: data.deadlineAt, timeLimitSeconds: data.timeLimitSeconds, questions: questions.map((question, position) => ({ ...question, position, id: `q-${position}` })) }; }
  } }); });
  try {
    const result = await InterviewService.createInvite('employer-1', 'app-1', {});
    assert.equal(transactionCalls, 1);
    assert.equal(saved.status, 'INVITED');
    assert.equal(saved.questions.create.length, 5);
    assert.equal(result.questions.length, 5);
    assert.equal(invitationNotification.type, 'INTERVIEW_INVITED');
    assert.equal(invitationNotification.userId, 'candidate-1');
    assert.equal(invitationNotification.link, '/seeker/interviews/session-1');
  } finally { restore(); }
}));

test('configured Colab VLM receives the requested payload and supplies questions', async () => mocks(async () => {
  const oldFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody: any;
  let requestHeaders: any;
  globalThis.fetch = (async (url: any, init: any) => { requestUrl = String(url); requestBody = JSON.parse(init.body); requestHeaders = init.headers; return { ok: true, json: async () => ({ questions }) } as Response; }) as any;
  let aiCalled = false;
  const restoreAi = replace(AiService, 'generateStructured', async () => { aiCalled = true; throw new Error('Gemini should not run'); });
  let saved: any;
  const restore: Array<() => void> = [() => { globalThis.fetch = oldFetch; }, restoreAi];
  mockInviteTransaction(restore, args => { saved = args.data; });
  try {
    const result = await InterviewService.createInvite('employer-1', 'app-1', {});
    assert.equal(requestUrl, 'https://colab.example/generate-interview');
    assert.deepEqual(Object.keys(requestBody).sort(), ['cv_json','job_description','job_title','language'].sort());
    assert.equal(new Headers(requestHeaders).get('ngrok-skip-browser-warning'), 'true');
    assert.equal(result.questions.length, 5);
    assert.equal(saved.aiProvider, 'Colab');
    assert.equal(aiCalled, false);
  } finally { restore.reverse().forEach(fn => fn()); }
}, { customUrl: 'https://colab.example/' }));

test('invalid Colab response falls back to five local technical questions without Gemini', async () => mocks(async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = (async () => ({ ok: true, json: async () => ({ questions: [{ prompt: 'invalid' }] }) } as Response)) as any;
  let aiCalls = 0;
  let saved: any;
  const restore: Array<() => void> = [() => { globalThis.fetch = oldFetch; }, replace(AiService, 'generateStructured', async () => { aiCalls++; throw new Error('Gemini must not be called'); })];
  mockInviteTransaction(restore, args => { saved = args.data; });
  try {
    const result = await InterviewService.createInvite('employer-1', 'app-1', {});
    assert.equal(result.questions.length, 5);
    assert.equal(saved.aiProvider, 'Local technical templates');
    assert.equal(aiCalls, 0);
    assert.equal(result.questions.filter((question: any) => question.category === 'CV_PROJECT_DEEP_DIVE').length, 2);
    assert.equal(result.questions.filter((question: any) => question.category === 'CORE_SOFTWARE_ENGINEERING').length, 3);
  } finally { restore.reverse().forEach(fn => fn()); }
}, { customUrl: 'https://colab.example' }));

test('Colab absence falls back to exactly five technical Turkish questions', async () => mocks(async () => {
  let saved: any;
  const restore: Array<() => void> = [];
  mockInviteTransaction(restore, args => { saved = args.data; });
  try {
    const result = await InterviewService.createInvite('employer-1', 'app-1', { questionCount: 7 });
    assert.equal(result.questions.length, 5);
    assert.equal(saved.aiProvider, 'Local technical templates');
    assert.ok(result.questions.every((question: any) => question.prompt.length >= 20));
    assert.ok(new Set(result.questions.map((question: any) => question.prompt)).size === 5);
    assert.ok(result.questions.every((question: any) => question.rubric.expected_key_points.length === 3));
  } finally { restore.reverse().forEach(fn => fn()); }
}, { aiError: true }));

test('agent interview is attached to an owned discovered job and persists five rubric questions atomically', async () => {
  const oldColab = process.env.COLAB_API_URL;
  const oldCustom = process.env.CUSTOM_VLM_URL;
  delete process.env.COLAB_API_URL; delete process.env.CUSTOM_VLM_URL;
  const restoreSource = replace(JobAgentService, 'getInterviewSource', async () => ({
    job: { id: 'discovered-1', title: 'Backend', description: 'API' },
    candidate: { parsed: { projects: [{ title: 'Search Platform', technologies: ['Node.js'] }], skills: [{ name: 'PostgreSQL' }] } }
  }));
  let data: any; let notification: any;
  const restoreTx = replace(prisma as any, '$transaction', async (callback: any) => callback({
    interviewSession: { create: async ({ data: input }: any) => { data = input; return { id: 'session-agent', status: 'INVITED', deadlineAt: input.deadlineAt }; } },
    notification: { create: async ({ data: input }: any) => { notification = input; return input; } }
  }));
  try {
    const result = await InterviewService.createInterviewFromDiscoveredJob('candidate-1', 'discovered-1');
    assert.equal(result.sessionId, 'session-agent');
    assert.equal(data.discoveredJobId, 'discovered-1');
    assert.equal(data.questions.create.length, 5);
    assert.ok(data.questions.create.every((question: any) => question.rubric.expected_key_points.length === 3));
    assert.equal(notification.userId, 'candidate-1');
  } finally {
    restoreTx(); restoreSource();
    if (oldColab === undefined) delete process.env.COLAB_API_URL; else process.env.COLAB_API_URL = oldColab;
    if (oldCustom === undefined) delete process.env.CUSTOM_VLM_URL; else process.env.CUSTOM_VLM_URL = oldCustom;
  }
});

test('agent interview forwards full job description, matchedSkills, missingSkills and requiredSkills to Colab', async () => {
  const oldColab = process.env.COLAB_API_URL;
  process.env.COLAB_API_URL = 'https://colab.example';
  const oldFetch = globalThis.fetch;
  let capturedBody: any;
  globalThis.fetch = (async (_url: any, init: any) => {
    capturedBody = JSON.parse(init.body);
    return { ok: true, json: async () => ({ questions }) } as Response;
  }) as any;
  const restoreSource = replace(JobAgentService, 'getInterviewSource', async () => ({
    job: {
      id: 'discovered-2', title: 'Senior Backend Engineer',
      description: 'Full job requirements: Python, FastAPI, Docker and Kubernetes experience.',
      matchedSkills: ['Python', 'FastAPI'],
      missingSkills: ['Docker', 'Kubernetes']
    },
    candidate: { parsed: { projects: [{ title: 'Search Platform', technologies: ['Python'] }], skills: [{ name: 'Python' }] } }
  }));
  let savedSnapshot: any;
  const restoreTx = replace(prisma as any, '$transaction', async (callback: any) => callback({
    interviewSession: { create: async ({ data }: any) => { savedSnapshot = data.sourceSnapshot; return { id: 'session-colab', status: 'INVITED', deadlineAt: data.deadlineAt }; } },
    notification: { create: async ({ data }: any) => data }
  }));
  try {
    await InterviewService.createInterviewFromDiscoveredJob('candidate-1', 'discovered-2');
    assert.equal(capturedBody.job_title, 'Senior Backend Engineer');
    assert.equal(capturedBody.job_description, 'Full job requirements: Python, FastAPI, Docker and Kubernetes experience.');
    assert.deepEqual(capturedBody.requiredSkills, ['Python', 'FastAPI', 'Docker', 'Kubernetes']);
    assert.deepEqual(capturedBody.matchedSkills, ['Python', 'FastAPI']);
    assert.deepEqual(capturedBody.missingSkills, ['Docker', 'Kubernetes']);
    assert.deepEqual(savedSnapshot.job.requiredSkills, ['Python', 'FastAPI', 'Docker', 'Kubernetes']);
  } finally {
    globalThis.fetch = oldFetch;
    restoreTx();
    restoreSource();
    if (oldColab === undefined) delete process.env.COLAB_API_URL; else process.env.COLAB_API_URL = oldColab;
  }
});

test('candidate cannot retrieve another user interview session', async () => {
  const restore = replace((prisma as any).interviewSession, 'findFirst', async () => null);
  try { await assert.rejects(InterviewService.getCandidateSession('candidate-2', 'session-1'), (error: any) => error.statusCode === 404); }
  finally { restore(); }
});

test('candidate interview view includes discovered external job title and prep answer hints', async () => {
  const restore = replace((prisma as any).interviewSession, 'findFirst', async () => ({
    id: 'session-discovered', discoveredJobId: 'discovered-1', applicationId: null, status: 'INVITED',
    deadlineAt: new Date(Date.now() + 60_000), startedAt: null, timeLimitSeconds: 1800,
    application: null,
    discoveredJob: { id: 'discovered-1', title: 'Platform Engineer', company: 'Acme' },
    questions: [{
      id: 'question-1', position: 0, category: 'CORE_SOFTWARE_ENGINEERING', competency: 'Concurrency',
      prompt: 'Üretim ortamında yarış koşullarını nasıl önlersiniz?', timeLimitSeconds: 360,
      rubric: { difficulty: 'Hard', expected_key_points: ['Idempotency key kullanımı'] }, response: null
    }]
  }));
  try {
    const result = await InterviewService.getCandidateSession('candidate-1', 'session-discovered');
    assert.equal(result.job?.title, 'Platform Engineer');
    assert.equal(result.job?.company.name, 'Acme');
    assert.deepEqual(result.questions[0].rubric?.expected_key_points, ['Idempotency key kullanımı']);
  } finally { restore(); }
});

test('question output schema rejects fewer than three questions', () => {
  assert.equal(interviewQuestionsSchema.safeParse({ questions: [] }).success, false);
});

test('server timeout rejects response writes and marks the session expired', async () => {
  const restoreFind = replace((prisma as any).interviewSession, 'findFirst', async () => ({ id: 'session-1', status: 'IN_PROGRESS', deadlineAt: new Date(Date.now() + 60_000), startedAt: new Date(Date.now() - 60_000), timeLimitSeconds: 30, questions: [{ id: 'q-1', timeLimitSeconds: 30, startedAt: new Date(Date.now() - 60_000) }] }));
  let status: string | undefined;
  const restoreUpdate = replace((prisma as any).interviewSession, 'update', async ({ data }: any) => { status = data.status; return {}; });
  try {
    await assert.rejects(InterviewService.saveResponse('candidate-1', 'session-1', 'q-1', 'Answer'), (error: any) => error.statusCode === 410);
    assert.equal(status, 'EXPIRED');
  } finally { restoreFind(); restoreUpdate(); }
});

test('candidate interview submission atomically notifies the owning employer', async () => {
  const restoreFind = replace((prisma as any).interviewSession, 'findFirst', async () => ({
    id: 'session-1', status: 'IN_PROGRESS', deadlineAt: new Date(Date.now() + 60_000), startedAt: new Date(), timeLimitSeconds: 3600,
    application: { job: { title: 'Backend', company: { userId: 'employer-1' } } },
    questions: [{ response: { answer: 'Yanıt' } }]
  }));
  let notification: any;
  const restoreTransaction = replace(prisma as any, '$transaction', async (callback: any) => callback({
    interviewSession: { updateMany: async () => ({ count: 1 }) },
    notification: { create: async ({ data }: any) => { notification = data; return data; } }
  }));
  try {
    const result = await InterviewService.submit('candidate-1', 'session-1');
    assert.equal(result.status, 'SUBMITTED');
    assert.equal(notification.userId, 'employer-1');
    assert.equal(notification.type, 'INTERVIEW_SUBMITTED');
  } finally { restoreFind(); restoreTransaction(); }
});

test('employer evaluation notifies candidate with score only and never private notes', async () => {
  const restoreFind = replace((prisma as any).interviewSession, 'findFirst', async () => ({
    id: 'session-1', status: 'SUBMITTED', employerScore: null, evaluatedAt: null,
    application: { userId: 'candidate-1', job: { title: 'Backend' } }, questions: [{ id: 'q-1' }]
  }));
  let notification: any;
  let responseScore: number | undefined;
  const restoreTransaction = replace(prisma as any, '$transaction', async (callback: any) => callback({
    interviewResponse: { updateMany: async ({ data }: any) => { responseScore = data.employerScore; return { count: 1 }; } },
    interviewSession: { update: async ({ data }: any) => ({ ...data }) },
    notification: { create: async ({ data }: any) => { notification = data; return data; } }
  }));
  try {
    await InterviewService.evaluate('employer-1', 'session-1', 85, 'İşverene özel not', [{ questionId: 'q-1', score: 85 }]);
    assert.equal(responseScore, 85);
    assert.equal(notification.userId, 'candidate-1');
    assert.equal(notification.type, 'INTERVIEW_EVALUATED');
    assert.match(notification.message, /85\/100/);
    assert.equal(notification.message.includes('İşverene özel not'), false);
  } finally { restoreFind(); restoreTransaction(); }
});
