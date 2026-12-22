import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AiService, cvAnalysisResultSchema } from './ai.service';
import { CvService } from './cv.service';
import { PdfService } from './pdf.service';

function replaceMethod(target: any, method: string, implementation: (...args: any[]) => any) {
  const original = target[method];
  target[method] = implementation;
  return () => { target[method] = original; };
}

test('CV analysis schema accepts unavailable personal details as null and languages as empty data', () => {
  const parsed = cvAnalysisResultSchema.parse({
    personalInfo: { firstName: null, lastName: null, email: null, phone: null, location: null, linkedIn: null, website: null },
    summary: 'CV summary', skills: [], experiences: [], educations: [], projects: [], certificates: [], languages: [],
    scoreBreakdown: { sectionCompleteness: 0, detailClarity: 0, evidenceSupport: 0, achievementClarity: 0, organization: 0 },
    scoreRationale: 'No supported details', strengths: [], weaknesses: [], recommendations: [], overallScore: 0
  });
  assert.equal(parsed.personalInfo?.email, null);
  assert.deepEqual(parsed.languages, []);
});

test('AiService.analyzeCvPdf rejects with 503 when CUSTOM_VLM_URL is empty instead of falling back to Gemini', async () => {
  const originalUrl = env.CUSTOM_VLM_URL;
  env.CUSTOM_VLM_URL = '';
  try {
    await assert.rejects(
      AiService.analyzeCvPdf('mock-cv.pdf'),
      (error: any) => error.statusCode === 503 && /CUSTOM_VLM_URL/.test(error.message)
    );
  } finally {
    env.CUSTOM_VLM_URL = originalUrl;
  }
});

test('AiService.analyzeCvPdf logs and forwards FastAPI detail when VLM returns 500', async () => {
  const originalUrl = env.CUSTOM_VLM_URL;
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const tmpFile = path.join(os.tmpdir(), `smartcareer-vlm-err-${Date.now()}.pdf`);
  fs.writeFileSync(tmpFile, '%PDF-1.4\n%err-mock');
  env.CUSTOM_VLM_URL = 'http://localhost:8000';

  const logged: unknown[][] = [];
  console.error = (...args: unknown[]) => { logged.push(args); };
  globalThis.fetch = (async () => new Response(
    JSON.stringify({ detail: 'Traceback (most recent call last):\n  File "server.py"\ntorch.OutOfMemoryError: CUDA out of memory' }),
    { status: 500, headers: { 'Content-Type': 'application/json' } }
  )) as typeof fetch;

  try {
    await assert.rejects(
      AiService.analyzeCvPdf(tmpFile),
      (error: any) => error.statusCode === 502
        && error.expose === true
        && error.message.includes('500')
        && error.message.includes('CUDA out of memory')
    );
    assert.equal(logged.length, 1);
    assert.equal(logged[0][0], '[VLM_HTTP_ERROR]');
    assert.equal(logged[0][1], 500);
  } finally {
    env.CUSTOM_VLM_URL = originalUrl;
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('AiService.analyzeCvPdf normalizes invalid email, invalid skill level, missing overallScore and returns rawResponse', async () => {
  const originalUrl = env.CUSTOM_VLM_URL;
  const originalFetch = globalThis.fetch;
  const tmpFile = path.join(os.tmpdir(), `smartcareer-vlm-${Date.now()}.pdf`);
  fs.writeFileSync(tmpFile, '%PDF-1.4\n%image-only-mock');
  env.CUSTOM_VLM_URL = 'http://localhost:8000/';

  const vlmPayload = {
    provider: 'Qwen2.5-VL-7B (Custom QLoRA)',
    model: 'qwen25-vl-7b-smartcareer-v1',
    data: {
      personalInfo: { firstName: 'Ada', lastName: 'Lovelace', email: '', phone: null, location: 'Ankara' },
      summary: 'CV summary',
      skills: [{ name: 'Python', standardizedName: 'Python', category: 'Backend', level: 'Senior', evidenceText: 'Python', confidence: 0.9 }],
      experiences: [],
      educations: [],
      projects: [],
      certificates: [],
      languages: null,
      scoreBreakdown: { sectionCompleteness: 80, detailClarity: 60, evidenceSupport: 70, achievementClarity: 50, organization: 100 },
      scoreRationale: 'Weighted rubric rationale',
      strengths: ['Clear layout'],
      weaknesses: [],
      recommendations: []
    }
  };

  let requestedUrl = '';
  let requestHeaders: any;
  globalThis.fetch = (async (url: any, init?: RequestInit) => {
    requestedUrl = String(url);
    requestHeaders = init?.headers;
    return new Response(JSON.stringify(vlmPayload), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  try {
    const result = await AiService.analyzeCvPdf(tmpFile);
    assert.equal(requestedUrl, 'http://localhost:8000/analyze-cv');
    assert.equal(new Headers(requestHeaders).get('ngrok-skip-browser-warning'), 'true');
    assert.equal(result.provider, 'Qwen2.5-VL-7B (Custom QLoRA)');
    assert.equal(result.data.personalInfo?.email, null);
    assert.equal(result.data.skills[0].level, undefined);
    assert.deepEqual(result.data.languages, []);
    // 80*0.25 + 60*0.20 + 70*0.20 + 50*0.20 + 100*0.15 = 20 + 12 + 14 + 10 + 15 = 71
    assert.equal(result.data.overallScore, 71);
    assert.equal(typeof result.rawResponse, 'string');
    assert.equal(JSON.parse(result.rawResponse!).overallScore, 71);
  } finally {
    env.CUSTOM_VLM_URL = originalUrl;
    globalThis.fetch = originalFetch;
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('AiService.analyzeCvPdf accepts the Colab success/data envelope and normalizes compact or nullable fields', async () => {
  const originalUrl = env.CUSTOM_VLM_URL;
  const originalFetch = globalThis.fetch;
  const tmpFile = path.join(os.tmpdir(), `smartcareer-vlm-compact-${Date.now()}.pdf`);
  fs.writeFileSync(tmpFile, '%PDF-1.4\n%compact-vlm-mock');
  env.CUSTOM_VLM_URL = 'http://localhost:8000';
  globalThis.fetch = (async () => new Response(JSON.stringify({
    success: true,
    data: {
      fullName: 'Ada Lovelace', email: 'invalid-email', phone: 5551234,
      summary: null, skills: 'Python, SQL', education: null,
      experience: [{ title: 'Developer', company: null, description: null }],
      projects: ['Analytical Engine'], overallScore: '72'
    }
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })) as typeof fetch;

  try {
    const result = await AiService.analyzeCvPdf(tmpFile);
    assert.equal(result.data.personalInfo?.firstName, 'Ada');
    assert.equal(result.data.personalInfo?.lastName, 'Lovelace');
    assert.equal(result.data.personalInfo?.email, null);
    assert.equal(result.data.personalInfo?.phone, '5551234');
    assert.deepEqual(result.data.skills.map(skill => skill.name), ['Python', 'SQL']);
    assert.equal(result.data.skills[0].confidence, 0.7);
    assert.deepEqual(result.data.educations, []);
    assert.equal(result.data.experiences[0].position, 'Developer');
    assert.equal(result.data.experiences[0].company, 'Belirtilmemiş');
    assert.equal(result.data.projects[0].title, 'Analytical Engine');
    assert.deepEqual(result.data.projects[0].technologies, []);
    assert.equal(result.data.overallScore, 72);
    assert.deepEqual(result.data.recommendations, []);
  } finally {
    env.CUSTOM_VLM_URL = originalUrl;
    globalThis.fetch = originalFetch;
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('PdfService.tryExtractTextFromFile returns empty string for scanned/image-only PDF without throwing', async () => {
  const tmpFile = path.join(os.tmpdir(), `smartcareer-scan-${Date.now()}.pdf`);
  fs.writeFileSync(tmpFile, '%PDF-1.4\n%no-text-layer');
  try {
    const extracted = await PdfService.tryExtractTextFromFile(tmpFile);
    assert.equal(extracted, '');
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('uploadAndAnalyzeCv analyzes scanned/image PDF via VLM even when extracted text is empty', async () => {
  const analysis: any = {
    summary: 'Scanned CV summary',
    personalInfo: { firstName: 'Ada', lastName: 'Lovelace' },
    skills: [{ name: 'Python', standardizedName: 'Python', category: 'Backend', level: 'Expert', evidenceText: 'Python', confidence: 0.95 }],
    experiences: [], educations: [], projects: [], certificates: [], languages: [],
    scoreBreakdown: { sectionCompleteness: 70, detailClarity: 75, evidenceSupport: 80, achievementClarity: 70, organization: 85 },
    scoreRationale: 'Strong visual CV', strengths: ['Readable'], weaknesses: [], recommendations: [], overallScore: 76
  };
  let vlmCalledWith = '';
  let savedRawText: any = 'UNSET';
  let savedProvider = '';

  const tx: any = {
    cV: { update: async () => ({}) },
    skill: { upsert: async () => ({ id: 'skill-python', name: 'Python' }) },
    cVSkill: { create: async () => ({}) },
    education: { findFirst: async () => null, create: async () => ({}) },
    experience: { findFirst: async () => null, create: async () => ({}) },
    project: { findFirst: async () => null, create: async () => ({}) },
    certificate: { findFirst: async () => null, create: async () => ({}) },
    profile: { findUnique: async () => null },
    aIAnalysis: { update: async (args: any) => { savedProvider = args.data.provider; return {}; } }
  };

  const originalTryExtract = PdfService.tryExtractTextFromFile;
  const originalAnalyzePdf = AiService.analyzeCvPdf;
  const originalGetCv = CvService.getCvById;
  const restores = [
    replaceMethod(prisma.user as any, 'findUnique', async () => ({ id: 'candidate-1', profile: null })),
    replaceMethod(prisma.cV as any, 'create', async () => ({ id: 'cv-scan-1' })),
    replaceMethod(prisma.cV as any, 'update', async (args: any) => {
      if (Object.hasOwn(args.data, 'rawText')) savedRawText = args.data.rawText;
      return {};
    }),
    replaceMethod(prisma.aIAnalysis as any, 'create', async () => ({ id: 'attempt-scan-1' })),
    replaceMethod(prisma as any, '$transaction', async (callback: (client: any) => Promise<unknown>) => callback(tx))
  ];

  (PdfService as any).tryExtractTextFromFile = async () => '';
  (AiService as any).analyzeCvPdf = async (filePath: string) => {
    vlmCalledWith = filePath;
    return { data: analysis, provider: 'Qwen2.5-VL-7B (Custom QLoRA)', model: 'qwen25-vl-7b-smartcareer-v1' };
  };
  (CvService as any).getCvById = async () => ({ id: 'cv-scan-1', overallScore: 76 });

  try {
    const result = await CvService.uploadAndAnalyzeCv('candidate-1', {
      originalname: 'scanned.pdf',
      path: 'uploads/cv/scanned.pdf',
      mimetype: 'application/pdf',
      size: 1024
    } as any);
    assert.equal(savedRawText, null);
    assert.equal(vlmCalledWith, 'uploads/cv/scanned.pdf');
    assert.equal(savedProvider, 'Qwen2.5-VL-7B (Custom QLoRA)');
    assert.equal(result.overallScore, 76);
  } finally {
    (PdfService as any).tryExtractTextFromFile = originalTryExtract;
    (AiService as any).analyzeCvPdf = originalAnalyzePdf;
    (CvService as any).getCvById = originalGetCv;
    restores.reverse().forEach(restore => restore());
  }
});

test('CV reanalysis deletes only extracted skills and keeps manually added CVSkill records', async () => {
  const cv = { id: 'cv-1', userId: 'candidate-1', filePath: 'mock-cv.pdf', analysisStatus: 'COMPLETED' };
  const attempt = { id: 'analysis-2', createdAt: new Date('2026-01-02T00:00:00Z') };
  const analysis: any = {
    summary: 'CV summary',
    personalInfo: { firstName: 'Ada', phone: '555-123' },
    skills: [{ name: 'React', standardizedName: 'React', category: 'Frontend', level: 'Expert', evidenceText: 'React projects', confidence: 1 }],
    experiences: [], educations: [{ school: 'Example University', department: 'CS', degree: 'BSc', period: '2018-2022', sourceSnippet: 'Example University, CS' }], projects: [], certificates: [], languages: [],
    scoreBreakdown: { sectionCompleteness: 80, detailClarity: 80, evidenceSupport: 80, achievementClarity: 80, organization: 80 },
    scoreRationale: 'Fixture', strengths: [], weaknesses: [], recommendations: [], overallScore: 80
  };

  const existingSkills: any[] = [
    { id: 'manual-link', cvId: 'cv-1', skillId: 'skill-typescript', source: 'USER_ADDED' },
    { id: 'old-extracted-link', cvId: 'cv-1', skillId: 'skill-old', source: 'EXTRACTED' }
  ];
  let skillDeleteWhere: any;
  let upsertArgs: any;
  let attemptProvider = '';
  const tx: any = {
    cVSkill: {
      deleteMany: async ({ where }: any) => {
        skillDeleteWhere = where;
        const before = existingSkills.length;
        for (let index = existingSkills.length - 1; index >= 0; index -= 1) {
          if (existingSkills[index].cvId === where.cvId && existingSkills[index].source === where.source) existingSkills.splice(index, 1);
        }
        return { count: before - existingSkills.length };
      },
      upsert: async (args: any) => {
        upsertArgs = args;
        const link = { id: 'new-extracted-link', cvId: 'cv-1', skillId: 'skill-react', source: args.create.source };
        existingSkills.push(link);
        return link;
      }
    },
    education: { deleteMany: async () => ({ count: 0 }), findFirst: async () => ({ id: 'manual-education', cvId: null }), create: async () => { throw new Error('duplicate education must not be created'); } },
    experience: { deleteMany: async () => ({ count: 0 }), create: async () => ({}) },
    project: { deleteMany: async () => ({ count: 0 }), create: async () => ({}) },
    certificate: { deleteMany: async () => ({ count: 0 }), create: async () => ({}) },
    profile: { findUnique: async () => ({ userId: 'candidate-1', firstName: 'Manually entered', lastName: 'Candidate', phone: 'user-phone', location: null }), update: async () => { throw new Error('manual profile fields must not be overwritten'); } },
    cV: { update: async () => ({}) },
    skill: { upsert: async () => ({ id: 'skill-react', name: 'React' }) },
    aIAnalysis: { update: async () => ({}), updateMany: async () => ({ count: 0 }) }
  };

  const originalExists = fs.existsSync;
  const originalGetCv = CvService.getCvById;
  const originalPdf = PdfService.tryExtractTextFromFile;
  const originalAi = AiService.analyzeCvPdf;
  const restores = [
    replaceMethod(prisma.cV as any, 'update', async () => ({})),
    replaceMethod(prisma.aIAnalysis as any, 'create', async (args: any) => { attemptProvider = args.data.provider; return attempt; }),
    replaceMethod(prisma as any, '$transaction', async (callback: (client: any) => Promise<unknown>) => callback(tx))
  ];

  fs.existsSync = (() => true) as typeof fs.existsSync;
  (CvService as any).getCvById = async () => cv;
  (PdfService as any).tryExtractTextFromFile = async () => '';
  (AiService as any).analyzeCvPdf = async () => ({ data: analysis, provider: 'Qwen2.5-VL-7B (Custom QLoRA)', model: 'qwen25-vl-7b-smartcareer-v1' });

  try {
    await CvService.reanalyzeCv('cv-1', 'candidate-1');
    assert.equal(attemptProvider, 'Qwen2.5-VL-7B (Custom QLoRA)');
    assert.deepEqual(skillDeleteWhere, { cvId: 'cv-1', source: 'EXTRACTED' });
    assert.equal(existingSkills.some(item => item.id === 'manual-link' && item.source === 'USER_ADDED'), true);
    assert.equal(existingSkills.some(item => item.id === 'new-extracted-link' && item.source === 'EXTRACTED'), true);
    assert.equal(analysis.personalInfo.firstName, 'Ada');
    assert.deepEqual(upsertArgs.where.cvId_skillId, { cvId: 'cv-1', skillId: 'skill-react' });
  } finally {
    fs.existsSync = originalExists;
    (CvService as any).getCvById = originalGetCv;
    (PdfService as any).tryExtractTextFromFile = originalPdf;
    (AiService as any).analyzeCvPdf = originalAi;
    restores.reverse().forEach(restore => restore());
  }
});

test('failed CV reanalysis preserves the previous score and does not delete existing profile records', async () => {
  const cv = { id: 'cv-1', userId: 'candidate-1', filePath: 'mock-cv.pdf', analysisStatus: 'COMPLETED', overallScore: 82 };
  let initialCvUpdate: any;
  let deleteCalled = false;
  const originalExists = fs.existsSync;
  const originalGetCv = CvService.getCvById;
  const originalPdf = PdfService.tryExtractTextFromFile;
  const originalAi = AiService.analyzeCvPdf;
  const restores = [
    replaceMethod(prisma.cV as any, 'update', async (args: any) => { initialCvUpdate = initialCvUpdate || args; return {}; }),
    replaceMethod(prisma.aIAnalysis as any, 'create', async () => ({ id: 'failed-attempt' })),
    replaceMethod(prisma.aIAnalysis as any, 'update', async () => ({})),
    replaceMethod(prisma.cVSkill as any, 'deleteMany', async () => { deleteCalled = true; return { count: 0 }; }),
    replaceMethod(prisma.education as any, 'deleteMany', async () => { deleteCalled = true; return { count: 0 }; }),
    replaceMethod(prisma.experience as any, 'deleteMany', async () => { deleteCalled = true; return { count: 0 }; }),
    replaceMethod(prisma.project as any, 'deleteMany', async () => { deleteCalled = true; return { count: 0 }; }),
    replaceMethod(prisma.certificate as any, 'deleteMany', async () => { deleteCalled = true; return { count: 0 }; }),
    replaceMethod(prisma as any, '$transaction', async (queries: Promise<unknown>[]) => Promise.all(queries))
  ];
  fs.existsSync = (() => true) as typeof fs.existsSync;
  (CvService as any).getCvById = async () => cv;
  (PdfService as any).tryExtractTextFromFile = async () => '';
  (AiService as any).analyzeCvPdf = async () => { throw { statusCode: 502, message: 'VLM service unavailable', expose: true }; };
  try {
    await assert.rejects(CvService.reanalyzeCv('cv-1', 'candidate-1'), (error: any) => error.statusCode === 502);
    assert.equal(Object.hasOwn(initialCvUpdate.data, 'overallScore'), false);
    assert.equal(deleteCalled, false);
  } finally {
    fs.existsSync = originalExists; (CvService as any).getCvById = originalGetCv;
    (PdfService as any).tryExtractTextFromFile = originalPdf; (AiService as any).analyzeCvPdf = originalAi;
    restores.reverse().forEach(restore => restore());
  }
});
