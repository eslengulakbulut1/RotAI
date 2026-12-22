import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScreeningRecommendation } from '@prisma/client';
import { prisma } from '../config/prisma';
import { MatchService } from './match.service';
import { ScreeningService } from './screening.service';
import { screeningSettingsSchema } from '../validators/screening.validator';

const jobFixture = () => ({
  id: 'job-1', title: 'Backend Engineer', description: 'Python required', experienceLevel: 'Junior',
  jobSkills: [{ requiredLevel: 'Intermediate', importance: 'HIGH', skill: { name: 'Python', standardizedName: 'Python' } }]
});

const candidate = (applicationId: string, score: number | null, appliedAt = '2026-01-01T00:00:00.000Z', cvStatus = 'COMPLETED') => ({
  applicationId,
  userId: `user-${applicationId}`,
  email: `${applicationId}@example.test`,
  profile: { firstName: applicationId, lastName: 'Test' },
  status: 'SUBMITTED',
  appliedAt,
  cvStatus,
  cvFileName: score === null ? null : `${applicationId}.pdf`,
  analysis: score === null ? null : {
    score,
    matchedSkills: [{ name: 'Python', cvEvidence: 'CV kanıtı', importance: 'HIGH' }],
    missingSkills: [{ name: 'SQL', importance: 'MEDIUM' }],
    categoryScores: { technicalSkills: score, experience: null, education: null, projectsAndCertificates: null }
  }
});

async function withMocks<T>(options: {
  candidates?: ReturnType<typeof candidate>[];
  settings?: { minimumMatchScore: number; technicalInterviewQuota: number };
  owned?: boolean;
}, run: () => Promise<T>): Promise<T> {
  const originals = {
    jobFindFirst: (prisma.job as any).findFirst,
    configFindUnique: (prisma as any).jobScreeningConfig.findUnique,
    configUpsert: (prisma as any).jobScreeningConfig.upsert,
    runUpsert: (prisma as any).screeningRun.upsert,
    runFindUnique: (prisma as any).screeningRun.findUnique,
    decisionCreateMany: (prisma as any).screeningDecision.createMany,
    decisionFindMany: (prisma as any).screeningDecision.findMany,
    transaction: (prisma as any).$transaction,
    matchCandidates: MatchService.getEmployerJobCandidates
  };
  const storedRuns = new Map<string, any>();
  const storedDecisions = new Map<string, any>();
  let decisionId = 0;
  const settings = options.settings || { minimumMatchScore: 70, technicalInterviewQuota: 10 };
  const tx: any = {
    screeningRun: {
      upsert: async ({ where, create }: any) => {
        const fingerprint = where.jobId_inputFingerprint.inputFingerprint;
        const key = `${where.jobId_inputFingerprint.jobId}:${fingerprint}`;
        if (!storedRuns.has(key)) storedRuns.set(key, { id: `run-${storedRuns.size + 1}`, ...create, createdAt: new Date('2026-01-02T00:00:00.000Z') });
        return storedRuns.get(key);
      }
    },
    screeningDecision: {
      createMany: async ({ data, skipDuplicates }: any) => {
        assert.equal(skipDuplicates, true);
        for (const item of data) {
          const key = `${item.screeningRunId}:${item.applicationId}`;
          if (!storedDecisions.has(key)) storedDecisions.set(key, { id: `decision-${++decisionId}`, createdAt: new Date('2026-01-02T00:00:00.000Z'), ...item });
        }
        return { count: data.length };
      },
      findMany: async ({ where }: any) => [...storedDecisions.values()].filter(item => item.screeningRunId === where.screeningRunId)
    }
  };
  try {
    (prisma.job as any).findFirst = async () => options.owned === false ? null : jobFixture();
    (prisma as any).jobScreeningConfig.findUnique = async () => settings;
    (prisma as any).jobScreeningConfig.upsert = async ({ create, update }: any) => ({ jobId: 'job-1', ...create, ...update, updatedAt: new Date() });
    (prisma as any).screeningRun.upsert = tx.screeningRun.upsert;
    (prisma as any).screeningRun.findUnique = async ({ where }: any) => {
      const lookup = where.jobId_inputFingerprint;
      const stored = storedRuns.get(`${lookup.jobId}:${lookup.inputFingerprint}`);
      if (!stored) return null;
      return { ...stored, decisions: [...storedDecisions.values()].filter(item => item.screeningRunId === stored.id) };
    };
    (prisma as any).screeningDecision.createMany = tx.screeningDecision.createMany;
    (prisma as any).screeningDecision.findMany = tx.screeningDecision.findMany;
    (prisma as any).$transaction = async (callback: (client: any) => Promise<any>) => callback(tx);
    (MatchService as any).getEmployerJobCandidates = async () => options.candidates || [];
    return await run();
  } finally {
    (prisma.job as any).findFirst = originals.jobFindFirst;
    (prisma as any).jobScreeningConfig.findUnique = originals.configFindUnique;
    (prisma as any).jobScreeningConfig.upsert = originals.configUpsert;
    (prisma as any).screeningRun.upsert = originals.runUpsert;
    (prisma as any).screeningRun.findUnique = originals.runFindUnique;
    (prisma as any).screeningDecision.createMany = originals.decisionCreateMany;
    (prisma as any).screeningDecision.findMany = originals.decisionFindMany;
    (prisma as any).$transaction = originals.transaction;
    (MatchService as any).getEmployerJobCandidates = originals.matchCandidates;
  }
}

test('90 puanlı aday kontenjan içindeyse mülakat önerisi alır', async () => {
  await withMocks({ candidates: [candidate('app-90', 90)] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.groups.interviewRecommended[0].matchScore, 90);
    assert.equal(preview.groups.interviewRecommended[0].recommendation, ScreeningRecommendation.INTERVIEW_RECOMMENDED);
  });
});

test('70 puan eşik değerinde kabul edilir', async () => {
  await withMocks({ candidates: [candidate('app-70', 70)] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.groups.interviewRecommended.length, 1);
    assert.equal(preview.groups.rejectionRecommended.length, 0);
  });
});

test('69 puan olumsuz karar önerisi alır', async () => {
  await withMocks({ candidates: [candidate('app-69', 69)] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.groups.rejectionRecommended[0].matchScore, 69);
  });
});

test('eşik üzerindeki aday kontenjan dışında kalırsa bekleme listesine alınır', async () => {
  await withMocks({ settings: { minimumMatchScore: 70, technicalInterviewQuota: 1 }, candidates: [candidate('app-90', 90), candidate('app-80', 80)] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.groups.interviewRecommended[0].applicationId, 'app-90');
    assert.equal(preview.groups.waitlist[0].applicationId, 'app-80');
  });
});

test('puanı hesaplanamayan aday sıfıra çevrilmez ve inceleme gerektirir', async () => {
  await withMocks({ candidates: [candidate('app-no-score', null, undefined, 'FAILED')] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.groups.reviewRequired[0].matchScore, null);
    assert.equal(preview.groups.reviewRequired[0].recommendation, ScreeningRecommendation.REVIEW_REQUIRED);
    assert.equal(preview.groups.rejectionRecommended.length, 0);
  });
});

test('eşit puanlar başvuru tarihi, sonra application ID ile deterministik sıralanır', async () => {
  await withMocks({ settings: { minimumMatchScore: 70, technicalInterviewQuota: 1 }, candidates: [
    candidate('app-b', 80), candidate('app-old', 80, '2025-12-31T00:00:00.000Z'), candidate('app-a', 80)
  ] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.groups.interviewRecommended[0].applicationId, 'app-old');
    assert.deepEqual(preview.groups.waitlist.map(item => item.applicationId), ['app-a', 'app-b']);
  });
});

test('boş başvuru listesi boş gruplar üretir ve ön izleme kaydedilir', async () => {
  await withMocks({ candidates: [] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.candidates.length, 0);
    assert.equal(preview.groups.reviewRequired.length, 0);
    assert.ok(preview.previewId);
  });
});

test('kontenjandan az uygun aday varsa uygun adayların tamamı mülakat önerisi alır', async () => {
  await withMocks({ settings: { minimumMatchScore: 70, technicalInterviewQuota: 10 }, candidates: [candidate('app-80', 80), candidate('app-75', 75)] }, async () => {
    const preview = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(preview.groups.interviewRecommended.length, 2);
    assert.equal(preview.groups.waitlist.length, 0);
  });
});

test('başka işverene ait ilana erişim reddedilir', async () => {
  await withMocks({ owned: false }, async () => {
    await assert.rejects(ScreeningService.createPreview('employer-2', 'foreign-job'), (error: any) => error.statusCode === 404);
    await assert.rejects(ScreeningService.getSettings('employer-2', 'foreign-job'), (error: any) => error.statusCode === 404);
  });
});

test('aynı ön izleme tekrarı aynı run ve tekil başvuru kararlarını kullanır', async () => {
  await withMocks({ candidates: [candidate('app-90', 90)] }, async () => {
    const first = await ScreeningService.createPreview('employer-1', 'job-1');
    const second = await ScreeningService.createPreview('employer-1', 'job-1');
    assert.equal(first.previewId, second.previewId);
    assert.equal(first.candidates[0].decisionId, second.candidates[0].decisionId);
  });
});

test('ön izleme girdisi değiştiğinde eski sonuç güncel aday sonucu gibi sunulmaz', async () => {
  await withMocks({ candidates: [candidate('app-90', 90)] }, async () => {
    await assert.rejects(ScreeningService.getCurrentCandidates('employer-1', 'job-1'), (error: any) => error.statusCode === 409);
  });
});

test('ayarlar değişince önceki ön izleme güncel sonuç olarak sunulmaz', async () => {
  const settings = { minimumMatchScore: 70, technicalInterviewQuota: 10 };
  await withMocks({ settings, candidates: [candidate('app-90', 90)] }, async () => {
    await ScreeningService.createPreview('employer-1', 'job-1');
    settings.minimumMatchScore = 75;
    await assert.rejects(ScreeningService.getCurrentCandidates('employer-1', 'job-1'), (error: any) => error.statusCode === 409);
  });
});

test('ön eleme ayarları puan ve kontenjanı ilan bazında kaydeder', async () => {
  await withMocks({}, async () => {
    const result = await ScreeningService.updateSettings('employer-1', 'job-1', { minimumMatchScore: 82, technicalInterviewQuota: 4 });
    assert.equal(result.minimumMatchScore, 82);
    assert.equal(result.technicalInterviewQuota, 4);
  });
});

test('eşik ve kontenjan sınır dışı değerleri API validator tarafından reddedilir', () => {
  assert.equal(screeningSettingsSchema.safeParse({ body: { minimumMatchScore: 101, technicalInterviewQuota: 10 } }).success, false);
  assert.equal(screeningSettingsSchema.safeParse({ body: { minimumMatchScore: 70, technicalInterviewQuota: -1 } }).success, false);
  assert.equal(screeningSettingsSchema.safeParse({ body: { minimumMatchScore: 70.5, technicalInterviewQuota: 10 } }).success, false);
});
