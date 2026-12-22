import { randomUUID } from 'crypto';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { TailoredCVService } from '../services/tailored-cv.service';
import { findUnknownGeneratedCVEvidenceIds, GeneratedCVContent, generatedCVContentSchema } from '../validators/generated-cv.validator';

const runId = randomUUID();
const candidateEmail = `cv-studio-test-${runId}@example.test`;
const employerEmail = `cv-studio-employer-${runId}@example.test`;
let candidateId: string | undefined;
let employerId: string | undefined;
let temporarySkillId: string | undefined;

const anonymizedAnalysis = {
  personalInfo: { firstName: 'Deniz', lastName: 'Örnek', email: 'deniz.ornek@example.test', phone: null, location: 'Ankara, Türkiye', linkedIn: null, website: null },
  summary: 'Junior Python geliştiricisi; veri doğrulama betikleri ve REST API testlerinde deneyimli.',
  skills: [
    { name: 'Python', standardizedName: 'Python', category: 'Programming', level: 'Intermediate', evidenceText: 'Python', section: 'Skills', confidence: 0.98 },
    { name: 'SQL', standardizedName: 'SQL', category: 'Database', level: 'Beginner', evidenceText: 'SQL', section: 'Skills', confidence: 0.92 }
  ],
  experiences: [{
    position: 'Software Development Intern', company: 'Example Labs', period: 'June 2024 - August 2024', durationMonths: 3, isCurrent: false,
    description: 'Built Python data validation scripts and tested internal REST APIs.',
    sourceSnippet: 'At Example Labs (June-August 2024), built Python data validation scripts and tested internal REST APIs.'
  }],
  educations: [{ school: 'Ankara University', department: 'Computer Engineering', degree: 'BSc', period: '2020 - 2024', sourceSnippet: 'BSc Computer Engineering, Ankara University, 2020-2024.' }],
  projects: [{
    title: 'Expense Tracker API', description: 'A REST API for tracking expenses.', technologies: ['Python', 'FastAPI'], link: null,
    sourceSnippet: 'Expense Tracker API: built with Python and FastAPI to record and categorize expenses.'
  }],
  certificates: [{ name: 'Python Essentials', issuer: 'Example Academy', period: '2023', sourceSnippet: 'Python Essentials certificate, Example Academy, 2023.' }],
  languages: [{ name: 'English', proficiency: 'B2', sourceSnippet: 'English - B2.' }],
  scoreBreakdown: { sectionCompleteness: 78, detailClarity: 76, evidenceSupport: 82, achievementClarity: 70, organization: 80 },
  scoreRationale: 'Sample fixture for controlled integration test.',
  strengths: [], weaknesses: [], recommendations: [], overallScore: 77
};

function classifyError(error: any) {
  const message = typeof error?.message === 'string' ? error.message : '';
  if (/yapılandırılmamış/i.test(message)) return 'api_key_missing_or_placeholder';
  if (/doğrulanamadı/i.test(message)) return 'api_key_authentication';
  if (/model.*erişilemiyor|model_access/i.test(message)) return 'model_access';
  if (/kota|hız sınırı/i.test(message)) return 'quota_or_rate_limit';
  if (/bağlantı|zaman aşımı|servisi şu anda/i.test(message)) return 'network_or_provider';
  if (/json sözleşmesi|veri yapısına/i.test(message)) return 'json_validation';
  if (/kanıt|kaynak cv'de doğrulanmayan/i.test(message)) return 'source_evidence_validation';
  return 'other';
}

async function safeRecord(userId: string, cvId: string, scopeKey: string) {
  const row = await prisma.generatedCV.findFirst({ where: { userId, sourceCVId: cvId, scopeKey }, orderBy: { version: 'desc' } });
  if (!row) return null;
  return {
    id: row.id, type: row.type, status: row.status, reviewStatus: row.reviewStatus, title: row.title,
    version: row.version, jobId: row.jobId, aiProvider: row.aiProvider, aiModel: row.aiModel,
    jobMatchScore: (row.jobSnapshot as any)?.deterministicMatch?.score ?? null,
    matchedSkills: (row.jobSnapshot as any)?.deterministicMatch?.matchedSkills ?? [],
    missingRequiredSkills: (row.jobSnapshot as any)?.deterministicMatch?.missingRequiredSkills ?? []
  };
}

async function runScenario(name: string, scopeKey: string, generate: () => Promise<any>, userId: string, cvId: string) {
  const started = Date.now();
  try {
    const result = await generate();
    const record = result.generatedCV;
    const parsed = generatedCVContentSchema.safeParse(record.content);
    if (!parsed.success) throw new Error('Persisted CV failed Zod revalidation.');
    const snapshot = record.sourceSnapshot as any;
    const unknownEvidence = findUnknownGeneratedCVEvidenceIds(parsed.data as GeneratedCVContent, snapshot.evidence.map((entry: any) => entry.id));
    if (unknownEvidence.length) throw new Error(`Unknown source evidence: ${unknownEvidence.join(', ')}`);
    return {
      name, result: 'SUCCESS',
      rawGeminiResponse: result.diagnostics.rawResponse,
      validatedJson: parsed.data,
      sourceEvidence: snapshot.evidence.map((entry: any) => ({ id: entry.id, kind: entry.kind, text: entry.text })),
      evidenceReferencesVerified: true,
      durationMs: result.diagnostics.durationMs,
      tokenUsage: result.diagnostics.usage || null,
      model: result.diagnostics.model,
      provider: result.diagnostics.provider,
      generatedCV: {
        id: record.id, type: record.type, status: record.status, reviewStatus: record.reviewStatus,
        version: record.version, jobId: record.jobId, aiProvider: record.aiProvider, aiModel: record.aiModel,
        deterministicMatch: (record.jobSnapshot as any)?.deterministicMatch || null
      }
    };
  } catch (error: any) {
    return {
      name, result: 'FAILED', failureCategory: error?.failureCategory || classifyError(error),
      providerHttpStatus: error?.providerStatus || null,
      statusCode: error?.statusCode || null,
      safeError: error?.message || 'CV generation failed.',
      elapsedMs: Date.now() - started,
      generatedCV: await safeRecord(userId, cvId, scopeKey).catch(() => null)
    };
  }
}

async function main() {
  if (process.env.RUN_REAL_GEMINI_TEST !== 'true') {
    throw new Error('Set RUN_REAL_GEMINI_TEST=true to confirm the billable live API test.');
  }
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY === 'your_gemini_api_key_here') {
    throw new Error('Gemini API key is not configured.');
  }

  const candidate = await prisma.user.create({ data: { email: candidateEmail, passwordHash: `integration-${runId}`, role: 'JOB_SEEKER' } });
  candidateId = candidate.id;
  const employer = await prisma.user.create({ data: { email: employerEmail, passwordHash: `integration-${runId}`, role: 'EMPLOYER' } });
  employerId = employer.id;
  const company = await prisma.company.create({ data: { userId: employer.id, name: 'Anonymous Test Company' } });
  const job = await prisma.job.create({ data: {
    companyId: company.id, title: 'Junior Python Developer', location: 'Ankara',
    description: 'Responsibilities\nContribute to internal services.\nRequirements\nPython experience is required.\nFastAPI is preferred.',
    experienceLevel: 'Junior', status: 'ACTIVE'
  } });
  let pythonSkill = await prisma.skill.findUnique({ where: { name: 'Python' } });
  if (!pythonSkill) {
    pythonSkill = await prisma.skill.create({ data: { name: 'Python', standardizedName: 'Python', category: 'Programming' } });
    temporarySkillId = pythonSkill.id;
  }
  await prisma.jobSkill.create({ data: { jobId: job.id, skillId: pythonSkill.id, importance: 'HIGH', requiredLevel: 'Intermediate' } });
  const cv = await prisma.cV.create({ data: {
    userId: candidate.id, fileName: 'anonymous-sample.pdf', filePath: 'integration-fixture-not-a-file.pdf',
    fileType: 'application/pdf', fileSize: 0, rawText: 'Anonymized synthetic CV fixture.', analysisStatus: 'COMPLETED', overallScore: 77
  } });
  await prisma.aIAnalysis.create({ data: {
    cvId: cv.id, status: 'COMPLETED', provider: 'synthetic-fixture', modelName: 'fixture-v1', score: 77,
    summary: anonymizedAnalysis.summary, strengths: [], weaknesses: [], recommendations: [], rawResponse: anonymizedAnalysis as any
  } });

  const general = await runScenario('general_optimization', 'GENERAL',
    () => TailoredCVService.generateGeneralOptimizedCV(candidate.id, cv.id, { includeDiagnostics: true }), candidate.id, cv.id);
  const tailored = await runScenario('junior_python_job_tailoring', `JOB:${job.id}`,
    () => TailoredCVService.generateJobTailoredCV(candidate.id, job.id, cv.id, { includeDiagnostics: true }), candidate.id, cv.id);
  console.log(JSON.stringify({ providerConfigured: 'gemini', model: env.GEMINI_MODEL, testData: 'synthetic-anonymized', scenarios: [general, tailored] }, null, 2));
  if (general.result !== 'SUCCESS' || tailored.result !== 'SUCCESS') process.exitCode = 1;
}

main().catch(error => {
  console.error(JSON.stringify({ result: 'SETUP_FAILED', safeError: error?.message || 'Fixture setup failed.' }));
  process.exitCode = 1;
}).finally(async () => {
  try {
    if (candidateId) await prisma.user.deleteMany({ where: { id: candidateId } });
    if (employerId) await prisma.user.deleteMany({ where: { id: employerId } });
    if (temporarySkillId) await prisma.skill.deleteMany({ where: { id: temporarySkillId, cvSkills: { none: {} }, jobSkills: { none: {} } } });
  } finally {
    await prisma.$disconnect();
  }
});
