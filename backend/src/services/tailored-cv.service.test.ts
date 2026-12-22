import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GeneratedCVReviewStatus, GeneratedCVStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { GeneratedCVContent } from '../validators/generated-cv.validator';
import { TailoredCVService } from './tailored-cv.service';

const cvId = 'c7cbadcc-8e43-4cbd-b1df-fb19d604ee13';
const jobId = 'e5b07cee-d1c0-45a5-9ed8-663debe86d28';
const userId = 'b1fe4cd3-79d4-4eb7-a93c-aefe1d99ea28';
const source = {
  personalInfo: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', phone: null, location: null, linkedIn: null, website: null },
  summary: 'TypeScript geliştiricisi.',
  skills: [{ name: 'TypeScript', standardizedName: 'TypeScript', category: 'Programming', level: 'Intermediate', evidenceText: 'TypeScript', confidence: 0.99 }],
  experiences: [{ position: 'Developer', company: 'Acme', period: '2020-2022', durationMonths: 24, isCurrent: false, description: 'API geliştirdi.', sourceSnippet: 'Built APIs at Acme.' }],
  educations: [{ school: 'Ankara University', department: 'Computer Science', degree: 'BSc', period: '2016-2020', sourceSnippet: 'Computer Science at Ankara University.' }],
  projects: [{ title: 'Portfolio API', description: 'REST service', technologies: ['TypeScript'], link: null, sourceSnippet: 'Portfolio API built with TypeScript.' }],
  certificates: [{ name: 'Cloud Basics', issuer: 'Cloud Org', period: '2023', sourceSnippet: 'Cloud Basics certificate, Cloud Org, 2023.' }],
  languages: [{ name: 'English', proficiency: 'B2', sourceSnippet: 'English B2.' }],
  scoreBreakdown: { sectionCompleteness: 80, detailClarity: 80, evidenceSupport: 80, achievementClarity: 80, organization: 80 },
  scoreRationale: 'CV bölümleri mevcut.', strengths: [], weaknesses: [], recommendations: [], overallScore: 80
};

function evidenceId(kind: string, indexOrField?: string | number) {
  return `cv:${cvId}:${kind}${indexOrField === undefined ? '' : `:${indexOrField}`}`;
}

function content(overrides: Partial<GeneratedCVContent> = {}): GeneratedCVContent {
  return {
    personalInfo: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', phone: null, location: null, linkedIn: null, website: null },
    personalInfoEvidence: { firstName: [evidenceId('personal', 'firstName')], lastName: [evidenceId('personal', 'lastName')], email: [evidenceId('personal', 'email')] },
    professionalSummary: 'Ada geliştirici olarak TypeScript ve API deneyimine sahip.',
    professionalSummaryEvidenceIds: [evidenceId('summary')],
    skills: [{ name: 'TypeScript', category: 'Programming', level: 'Intermediate', sourceEvidenceIds: [evidenceId('skill', 0)] }],
    experiences: [{ position: 'Developer', company: 'Acme', period: '2020-2022', description: 'Acme için API geliştirdi.', achievements: [{ text: 'API geliştirdi.', sourceEvidenceIds: [evidenceId('experience', 0)] }], sourceEvidenceIds: [evidenceId('experience', 0)] }],
    education: [{ school: 'Ankara University', department: 'Computer Science', degree: 'BSc', period: '2016-2020', sourceEvidenceIds: [evidenceId('education', 0)] }],
    projects: [{ title: 'Portfolio API', description: 'TypeScript tabanlı API.', technologies: ['TypeScript'], link: null, sourceEvidenceIds: [evidenceId('project', 0)] }],
    certificates: [{ name: 'Cloud Basics', issuer: 'Cloud Org', period: '2023', sourceEvidenceIds: [evidenceId('certificate', 0)] }],
    languages: [{ name: 'English', proficiency: 'B2', sourceEvidenceIds: [evidenceId('language', 0)] }],
    ...overrides
  };
}

function replaceMethod(target: any, method: string, implementation: (...args: any[]) => any) {
  const original = target[method]; target[method] = implementation;
  return () => { target[method] = original; };
}

function setup(options: { cv?: any; cvMissing?: boolean; providerData?: any; job?: any; latestVersion?: number } = {}) {
  const records: any[] = [];
  let nextId = 0;
  let cvUpdateCalled = false;
  let transactionAttempts = 0;
  let transactionOptions: any;
  const cv = options.cv || {
    id: cvId, userId, fileName: 'ada.pdf', uploadedAt: new Date('2026-01-01T00:00:00Z'), analysisStatus: 'COMPLETED',
    aiAnalyses: [{ status: 'COMPLETED', rawResponse: source, createdAt: new Date() }]
  };
  const job = options.job || {
    id: jobId, status: 'ACTIVE', title: 'TypeScript Developer', description: 'Requirements\nTypeScript experience required.',
    location: 'Ankara', workType: 'HYBRID', employmentType: 'FULL_TIME', experienceLevel: 'Mid Level',
    company: { name: 'Example' }, jobSkills: [{ skill: { name: 'TypeScript', standardizedName: 'TypeScript' }, requiredLevel: 'Intermediate', importance: 'HIGH' }]
  };
  const output = options.providerData ?? content();
  const provider = {
    name: 'gemini',
    model: 'gemini-test',
    generateStructured: async ({ input }: any) => {
      const parsed = JSON.parse(input);
      assert.equal(parsed.sourceSnapshot.cvId, cvId);
      return { data: output, provider: 'Google Gemini', model: 'gemini-test' };
    }
  };
  const restoreFactory = replaceMethod(TailoredCVService, 'providerFactory', () => provider);
  const restores = [
    replaceMethod(prisma.cV as any, 'findFirst', async (args: any) => {
      assert.equal(args.where.userId, userId);
      if (options.cvMissing) return null;
      if (args.where.id && args.where.id !== cv.id) return null;
      return cv;
    }),
    replaceMethod(prisma.job as any, 'findUnique', async () => job),
    replaceMethod(prisma.skill as any, 'findMany', async () => [{ name: 'TypeScript', standardizedName: 'TypeScript' }]),
    replaceMethod(prisma.cV as any, 'update', async () => { cvUpdateCalled = true; throw new Error('Original CV must stay untouched'); }),
    replaceMethod(prisma.generatedCV as any, 'update', async (args: any) => {
      const record = records.find(item => item.id === args.where.id && item.userId === args.where.userId);
      if (!record) throw new Error('Generated CV not found');
      Object.assign(record, args.data);
      return { ...record };
    }),
    replaceMethod(prisma.generatedCV as any, 'findFirst', async (args: any) => {
      if (args.where.id) return records.find(item => item.id === args.where.id && item.userId === args.where.userId) || null;
      return records.filter(item => item.userId === args.where.userId && item.sourceCVId === args.where.sourceCVId && item.scopeKey === args.where.scopeKey)
        .sort((a, b) => b.version - a.version)[0] || (options.latestVersion && options.latestVersion > 0 ? { version: options.latestVersion } : null);
    }),
    replaceMethod(prisma.generatedCV as any, 'create', async (args: any) => {
      const record = { id: `generated-${++nextId}`, createdAt: new Date(), updatedAt: new Date(), ...args.data };
      records.push(record); return { ...record };
    }),
    replaceMethod(prisma.generatedCV as any, 'findMany', async ({ where }: any) => records.filter(item => item.userId === where.userId)),
    replaceMethod(prisma.generatedCV as any, 'updateMany', async (args: any) => {
      const record = records.find(item => item.id === args.where.id && item.userId === args.where.userId
        && item.status === args.where.status && item.reviewStatus === args.where.reviewStatus);
      if (!record) return { count: 0 };
      Object.assign(record, args.data); return { count: 1 };
    }),
    replaceMethod(prisma as any, '$transaction', async (callback: any, txOptions: any) => {
      transactionAttempts += 1; transactionOptions = txOptions;
      if (options.latestVersion === -1 && transactionAttempts === 1) throw { code: 'P2034' };
      const tx = { generatedCV: {
        findFirst: async (args: any) => {
          const result = await (prisma.generatedCV as any).findFirst(args);
          return result || null;
        },
        create: async (args: any) => (prisma.generatedCV as any).create(args)
      } };
      return callback(tx);
    })
  ];
  const restore = () => { restores.reverse().forEach(fn => fn()); restoreFactory(); };
  return { records, restore, provider, get cvUpdateCalled() { return cvUpdateCalled; }, get transactionAttempts() { return transactionAttempts; }, get transactionOptions() { return transactionOptions; } };
}

test('general optimized CV is generated, verified, snapshotted and remains DRAFT', async () => {
  const mock = setup();
  try {
    const result = await TailoredCVService.generateGeneralOptimizedCV(userId, cvId);
    assert.equal(result.type, 'GENERAL_OPTIMIZED');
    assert.equal(result.version, 1);
    assert.equal(result.status, GeneratedCVStatus.COMPLETED);
    assert.equal(result.reviewStatus, GeneratedCVReviewStatus.DRAFT);
    assert.equal(result.aiProvider, 'Google Gemini');
    assert.equal(result.aiModel, 'gemini-test');
    assert.equal((result.sourceSnapshot as any).cvId, cvId);
    assert.equal(result.jobSnapshot, null);
    assert.equal(mock.cvUpdateCalled, false);
  } finally { mock.restore(); }
});

test('general template draft maps only analyzed source data without invoking an AI provider', async () => {
  const mock = setup();
  const originalFactory = TailoredCVService.providerFactory;
  TailoredCVService.providerFactory = () => { throw new Error('Template generation must not request an AI provider'); };
  try {
    const result = await TailoredCVService.createTemplateDraft(userId, cvId);
    assert.equal(result.type, 'GENERAL_TEMPLATE');
    assert.equal(result.status, GeneratedCVStatus.COMPLETED);
    assert.equal(result.reviewStatus, GeneratedCVReviewStatus.DRAFT);
    assert.equal(result.aiProvider, null);
    assert.equal(result.aiModel, null);
    assert.equal((result.content as any).personalInfo.firstName, 'Ada');
    assert.equal((result.content as any).skills[0].name, 'TypeScript');
    assert.deepEqual((result.content as any).skills[0].sourceEvidenceIds, [evidenceId('skill', 0)]);
    assert.equal((result.content as any).experiences[0].company, 'Acme');
    assert.equal((result.sourceSnapshot as any).cvId, cvId);
    assert.equal(mock.cvUpdateCalled, false);
  } finally { TailoredCVService.providerFactory = originalFactory; mock.restore(); }
});

test('job template uses deterministic match ordering and its own version scope without AI', async () => {
  const mock = setup();
  const originalFactory = TailoredCVService.providerFactory;
  TailoredCVService.providerFactory = () => { throw new Error('Template generation must not request an AI provider'); };
  try {
    const result = await TailoredCVService.createTemplateDraft(userId, cvId, jobId);
    assert.equal(result.type, 'JOB_TEMPLATE');
    assert.equal(result.scopeKey, `TEMPLATE:JOB:${jobId}`);
    assert.equal(result.jobId, jobId);
    assert.equal((result.jobSnapshot as any).deterministicMatch.score, 100);
    assert.equal((result.content as any).skills[0].name, 'TypeScript');
    assert.equal(result.aiProvider, null);
    assert.equal(mock.cvUpdateCalled, false);
  } finally { TailoredCVService.providerFactory = originalFactory; mock.restore(); }
});

test('job tailored CV uses deterministic matching and stores the job snapshot without AI score input', async () => {
  const mock = setup();
  try {
    const result = await TailoredCVService.generateJobTailoredCV(userId, jobId, cvId);
    const jobSnapshot = result.jobSnapshot as any;
    assert.equal(result.type, 'JOB_TAILORED');
    assert.equal(result.scopeKey, `JOB:${jobId}`);
    assert.equal(jobSnapshot.deterministicMatch.score, 100);
    assert.equal(jobSnapshot.deterministicMatch.matchedSkills[0].name, 'TypeScript');
    assert.equal(mock.cvUpdateCalled, false);
  } finally { mock.restore(); }
});

test('user without a CV cannot create a generated CV', async () => {
  const mock = setup({ cvMissing: true });
  try { await assert.rejects(TailoredCVService.generateGeneralOptimizedCV(userId), (error: any) => error.statusCode === 404); assert.equal(mock.records.length, 0); }
  finally { mock.restore(); }
});

test('a CV owned by a different user cannot be selected', async () => {
  const mock = setup({ cv: { id: cvId, userId: 'different-user' }, cvMissing: true });
  try { await assert.rejects(TailoredCVService.generateGeneralOptimizedCV(userId, cvId), (error: any) => error.statusCode === 404); }
  finally { mock.restore(); }
});

test('CV whose analysis is incomplete is rejected before creating a version', async () => {
  const mock = setup({ cv: { id: cvId, userId, analysisStatus: 'PROCESSING', aiAnalyses: [] } });
  try { await assert.rejects(TailoredCVService.generateGeneralOptimizedCV(userId, cvId), (error: any) => error.statusCode === 409); assert.equal(mock.records.length, 0); }
  finally { mock.restore(); }
});

test('invented skills are rejected and failed output is persisted as FAILED', async () => {
  const mock = setup({ providerData: content({ skills: [{ name: 'Kubernetes', category: 'Cloud', level: 'Expert', sourceEvidenceIds: [evidenceId('skill', 0)] }] }) });
  try {
    await assert.rejects(TailoredCVService.generateGeneralOptimizedCV(userId, cvId), (error: any) => /doğrulanmayan beceri/i.test(error.message));
    assert.equal(mock.records[0].status, GeneratedCVStatus.FAILED);
    assert.equal(mock.records[0].reviewStatus, GeneratedCVReviewStatus.DRAFT);
    assert.equal(mock.records[0].content, undefined);
  } finally { mock.restore(); }
});

test('invalid JSON shape and unknown source evidence are rejected', async t => {
  await t.test('invalid schema', async () => {
    const mock = setup({ providerData: { ...content(), unknownField: 'not allowed' } });
    try { await assert.rejects(TailoredCVService.generateGeneralOptimizedCV(userId, cvId), (error: any) => /JSON sözleşmesine/i.test(error.message)); assert.equal(mock.records[0].status, GeneratedCVStatus.FAILED); }
    finally { mock.restore(); }
  });
  await t.test('unknown evidence reference', async () => {
    const mock = setup({ providerData: content({ professionalSummaryEvidenceIds: ['invented-source-id'] }) });
    try { await assert.rejects(TailoredCVService.generateGeneralOptimizedCV(userId, cvId), (error: any) => /kanıtlar içeriyor/i.test(error.message)); assert.equal(mock.records[0].status, GeneratedCVStatus.FAILED); }
    finally { mock.restore(); }
  });
});

test('general and per-job CV version scopes are independent and serializable retry resolves conflicts', async () => {
  const mock = setup({ latestVersion: -1 });
  try {
    const general = await TailoredCVService.generateGeneralOptimizedCV(userId, cvId);
    const tailored = await TailoredCVService.generateJobTailoredCV(userId, jobId, cvId);
    assert.equal(general.version, 1);
    assert.equal(tailored.version, 1);
    assert.equal(mock.transactionAttempts, 3); // one retry for general, one transaction for job
    assert.equal(mock.transactionOptions.isolationLevel, 'Serializable');
  } finally { mock.restore(); }
});

test('DRAFT CV can be edited, while APPROVED CV is protected', async () => {
  const mock = setup();
  try {
    const draft = await TailoredCVService.generateGeneralOptimizedCV(userId, cvId);
    const updated = await TailoredCVService.updateGeneratedCV(userId, draft.id, { title: 'Ada - Optimize CV' });
    assert.equal(updated.title, 'Ada - Optimize CV');
    await TailoredCVService.approveGeneratedCV(userId, draft.id);
    await assert.rejects(TailoredCVService.updateGeneratedCV(userId, draft.id, { title: 'Cannot edit' }), (error: any) => error.statusCode === 409);
    assert.equal(mock.records[0].reviewStatus, GeneratedCVReviewStatus.APPROVED);
  } finally { mock.restore(); }
});

test('approval and archive endpoints require record ownership', async () => {
  const mock = setup();
  try {
    const draft = await TailoredCVService.generateGeneralOptimizedCV(userId, cvId);
    await assert.rejects(TailoredCVService.getGeneratedCVById('another-user', draft.id), (error: any) => error.statusCode === 404);
    await TailoredCVService.archiveGeneratedCV(userId, draft.id);
    assert.equal(mock.records[0].reviewStatus, GeneratedCVReviewStatus.ARCHIVED);
  } finally { mock.restore(); }
});

test('source CV remains unchanged by generated CV create, edit and approval', async () => {
  const mock = setup();
  try {
    const generated = await TailoredCVService.generateGeneralOptimizedCV(userId, cvId);
    await TailoredCVService.updateGeneratedCV(userId, generated.id, { content: content({ professionalSummary: 'Düzenlenmiş özet.' }) });
    await TailoredCVService.approveGeneratedCV(userId, generated.id);
    assert.equal(mock.cvUpdateCalled, false);
  } finally { mock.restore(); }
});

