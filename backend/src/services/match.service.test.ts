import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../config/prisma';
import { AiService, type CvAnalysisOutput } from './ai.service';
import { calculateDeterministicMatch, extractDescriptionRequirements, MatchService } from './match.service';

const emptyCv = (): CvAnalysisOutput => ({
  personalInfo: {}, languages: [],
  summary: 'CV özeti', skills: [], experiences: [], educations: [], projects: [], certificates: [],
  scoreBreakdown: { sectionCompleteness: 0, detailClarity: 0, evidenceSupport: 0, achievementClarity: 0, organization: 0 },
  scoreRationale: 'Fixture', strengths: [], weaknesses: [], recommendations: [], overallScore: 0
});
const requirement = (name: string, importance = 'HIGH', standardizedName: string | null = null) => ({ name, standardizedName, requiredLevel: 'Intermediate', importance });

test('CV becerisi ile ilan becerisi eşleşir; büyük/küçük harf duyarsızdır', () => {
  const cv = emptyCv();
  cv.skills.push({ name: 'React', standardizedName: 'React', category: 'Frontend', evidenceText: 'React', confidence: 1 });
  const result = calculateDeterministicMatch(cv, [requirement('react')]);
  assert.equal(result.score, 100);
  assert.equal(result.matchedSkills[0].name, 'react');
});

test('employer candidate matching hides jobs owned by another company before loading applications', async () => {
  const originalJobFind = (prisma.job as any).findFirst;
  const originalApps = (prisma.application as any).findMany;
  const originalSkills = (prisma.skill as any).findMany;
  let applicationsQueried = false;
  let skillsQueried = false;
  (prisma.job as any).findFirst = async () => null;
  (prisma.application as any).findMany = async () => { applicationsQueried = true; return []; };
  (prisma.skill as any).findMany = async () => { skillsQueried = true; return []; };
  try {
    await assert.rejects(MatchService.getEmployerJobCandidates('employer-2', 'foreign-job'), (error: any) => error.statusCode === 404);
    assert.equal(applicationsQueried, false);
    assert.equal(skillsQueried, false);
  } finally {
    (prisma.job as any).findFirst = originalJobFind;
    (prisma.application as any).findMany = originalApps;
    (prisma.skill as any).findMany = originalSkills;
  }
});

test('React eşleşir ama ilanda ayrıca istenen TypeScript eşleşmiş sayılmaz', () => {
  const cv = emptyCv();
  cv.skills.push({ name: 'React', standardizedName: 'React', category: 'Frontend', evidenceText: 'React', confidence: 1 });
  const result = calculateDeterministicMatch(cv, [requirement('React'), requirement('TypeScript')]);
  assert.deepEqual(result.matchedSkills.map(item => item.name), ['React']);
  assert.deepEqual(result.unverifiedSkills.map(item => item.name), ['TypeScript']);
  assert.equal(result.score, 50);
});

test('CVSkill dışında Project.technologies içindeki açık React kanıtı kullanılır ve kaynak korunur', () => {
  const result = calculateDeterministicMatch(emptyCv(), [requirement('React')], {
    projects: [{ title: 'Lezzet Durağı', technologies: ['React', 'Tailwind CSS', 'Vite'], description: null, sourceSnippet: null }]
  });
  assert.equal(result.matchedSkills[0].evidenceSources[0].source, 'PROJECT_TECHNOLOGY');
  assert.match(result.matchedSkills[0].cvEvidence, /Lezzet Durağı.*React/);
});

test('CVSkill ilişkisi AI JSON beceri listesinden bağımsız kanıt kaynağıdır', () => {
  const result = calculateDeterministicMatch(emptyCv(), [requirement('React')], {
    cvSkills: [{ name: 'react', standardizedName: 'React', evidenceText: 'React component geliştirme' }]
  });
  assert.equal(result.matchedSkills[0].evidenceSources[0].source, 'CV_SKILL');
});

test('CV dışındaki manuel profil becerisi PDF kanıtı olmadığı için ilan gereksinimini karşılamaz', () => {
  const result = calculateDeterministicMatch(emptyCv(), [requirement('React')], {
    cvSkills: [{ name: 'React', standardizedName: 'React', evidenceText: 'Kullanıcı tarafından eklendi', source: 'USER_ADDED' }]
  });
  assert.equal(result.matchedSkills.length, 0);
  assert.equal(result.unverifiedSkills[0].name, 'React');
});

test('proje açıklamasındaki tam beceri ifadesi eşleşir; Tailwind CSS yazımı normalize edilir', () => {
  const result = calculateDeterministicMatch(emptyCv(), [requirement('Tailwind', 'HIGH', 'Tailwind CSS')], {
    projects: [{ title: 'Lezzet Durağı', technologies: [], description: 'Tailwind CSS ile responsive arayüz geliştirdim.', sourceSnippet: null }]
  });
  assert.equal(result.matchedSkills[0].evidenceSources[0].source, 'PROJECT_DESCRIPTION');
});

test('JavaScript kısaltması JS kontrollü eş anlamlısı ile eşleşir', () => {
  const result = calculateDeterministicMatch(emptyCv(), [requirement('JavaScript')], {
    projects: [{ title: 'Web projesi', technologies: ['JS'], description: null, sourceSnippet: null }]
  });
  assert.equal(result.matchedSkills.length, 1);
});

test('JavaScript kanıtı Java gereksinimini karşılamaz', () => {
  const cv = emptyCv();
  cv.skills.push({ name: 'JavaScript', standardizedName: 'JavaScript', category: 'Frontend', evidenceText: 'JavaScript', confidence: 1 });
  const result = calculateDeterministicMatch(cv, [requirement('Java')]);
  assert.equal(result.matchedSkills.length, 0);
  assert.equal(result.unverifiedSkills[0].name, 'Java');
});

test('React kanıtı Docker gereksinimini karşılamaz', () => {
  const cv = emptyCv();
  cv.skills.push({ name: 'React', standardizedName: 'React', category: 'Frontend', evidenceText: 'React', confidence: 1 });
  assert.equal(calculateDeterministicMatch(cv, [requirement('Docker')]).matchedSkills.length, 0);
});

test('aynı becerinin birden çok kaynağı kanıtları biriktirir ama puan/ağırlık bir kez sayılır', () => {
  const cv = emptyCv();
  cv.skills.push({ name: 'React', standardizedName: 'React', category: 'Frontend', evidenceText: 'React', confidence: 1 });
  const result = calculateDeterministicMatch(cv, [requirement('React'), requirement('react', 'LOW')], {
    projects: [{ title: 'Lezzet Durağı', technologies: ['React'], description: 'React web uygulaması', sourceSnippet: null }]
  });
  assert.equal(result.score, 100);
  assert.equal(result.scoreBreakdown.totalWeight, 3);
  assert.equal(result.matchedSkills[0].evidenceSources.length, 3);
});

test('HIGH=3 ve MEDIUM=2 ağırlıklarıyla örnek sonuç yüzde 60 olur', () => {
  const cv = emptyCv();
  cv.skills.push({ name: 'React', standardizedName: 'React', category: 'Frontend', evidenceText: 'React', confidence: 1 });
  const result = calculateDeterministicMatch(cv, [requirement('React', 'HIGH'), requirement('TypeScript', 'MEDIUM')]);
  assert.equal(result.scoreBreakdown.matchedWeight, 3);
  assert.equal(result.scoreBreakdown.totalWeight, 5);
  assert.equal(result.score, 60);
});

test('yapılandırılmış gereksinim yoksa puan null olur, yüzde sıfır üretilmez', () => {
  const result = calculateDeterministicMatch(emptyCv(), []);
  assert.equal(result.score, null);
});

test('ilan açıklamasındaki gereksinim bölümünden yalnızca bilinen beceri adları kontrollü eklenir', () => {
  const known = [{ name: 'React', standardizedName: 'React' }, { name: 'Docker', standardizedName: 'Docker' }];
  const parsed = extractDescriptionRequirements('Gereksinimler:\n- React\n- Docker', known, [requirement('React')]);
  assert.equal(parsed.length, 2);
  assert.equal(parsed.find(item => item.name === 'Docker')?.source, 'JOB_DESCRIPTION');
  assert.equal(parsed.find(item => item.name === 'React')?.source, 'JOB_SKILL');
});

test('ilan açıklamasındaki ilgisiz teknoloji anışı tek başına gereksinim sayılmaz', () => {
  const parsed = extractDescriptionRequirements('Ürünümüz React ile geliştirilmiştir.', [{ name: 'React' }], []);
  assert.equal(parsed.length, 0);
});

test('çok ölçütlü puan teknik/deneyim/eğitim/proje kriterlerini merkezi ağırlıklarla birleştirir', () => {
  const cv = emptyCv();
  cv.skills.push({ name: 'React', standardizedName: 'React', category: 'Frontend', evidenceText: 'React', confidence: 1 });
  const result = calculateDeterministicMatch(cv, [requirement('React')], {}, {
    description: 'Minimum 2 years experience. Bachelor degree required. Portfolio preferred. Certification preferred.', experienceLevel: 'Mid Level'
  });
  assert.deepEqual(result.categoryScores, { technicalSkills: 100, experience: null, education: null, projectsAndCertificates: null });
  assert.equal(result.score, 100);
  assert.deepEqual(result.scoreBreakdown.categoryWeights, { technicalSkills: 60, experience: 20, education: 10, projectsAndCertificates: 10 });
});

test('HIGH zorunlu, MEDIUM/LOW tercih edilen beceriler olarak ayrılır; CV yokluğu gerçek eksik diye sunulmaz', () => {
  const result = calculateDeterministicMatch(emptyCv(), [requirement('React', 'HIGH'), requirement('Docker', 'MEDIUM')]);
  assert.deepEqual(result.missingRequiredSkills.map(s => s.name), ['React']);
  assert.deepEqual(result.missingPreferredSkills.map(s => s.name), ['Docker']);
  assert.equal(result.score, 0);
  assert.equal(result.unverifiedSkills.every(s => s.status === 'CV’de belirtilmemiş'), true);
});

test('ilan açıklamasındaki tercih edilen beceri ayırt edilir', () => {
  const parsed = extractDescriptionRequirements('Tercihen Docker bilgisi.', [{ name: 'Docker' }], []);
  assert.equal(parsed[0].requirementType, 'PREFERRED');
});

test('deneyim tarihleriyle minimum süre puanlanır; proje deneyimi profesyonel süreye eklenmez', () => {
  const result = calculateDeterministicMatch(emptyCv(), [], {
    experiences: [{ position: 'Developer', company: 'Example', startDate: '2023-01-01', endDate: '2024-01-01' }],
    projects: [{ title: 'Project', technologies: ['React'] }]
  }, { description: 'At least 2 years of experience required.', experienceLevel: 'Senior', title: 'Developer' });
  assert.equal(result.categoryScores.experience, 50);
  assert.equal(result.score, 50);
});

test('CV analiz JSON durationMonths alanı veritabanı tarihleri yokken doğrulanabilir deneyim süresi sağlar', () => {
  const cv = emptyCv();
  cv.experiences.push({ position: 'Developer', company: 'Example', durationMonths: 12, description: 'Software developer', sourceSnippet: 'Developer at Example' });
  const result = calculateDeterministicMatch(cv, [], {}, { description: 'At least 2 years of experience required.', title: 'Developer' });
  assert.equal(result.categoryScores.experience, 50);
});

test('eğitim yalnızca ilanda belirtilince ve CV kaydı mevcutsa puana katılır', () => {
  const cv = emptyCv(); cv.educations.push({ school: 'Example', department: 'Computer Science', degree: 'Bachelor', sourceSnippet: 'Bachelor degree' });
  const result = calculateDeterministicMatch(cv, [], {}, { description: 'Bachelor degree required.' });
  assert.equal(result.categoryScores.education, 100);
  const unknown = calculateDeterministicMatch(emptyCv(), [], {}, { description: 'Bachelor degree required.' });
  assert.equal(unknown.categoryScores.education, null);
});

test('proje ve sertifika kriteri kanıtlanmış kayıtlardan puanlanır, aynı beceri kanıtları mükerrer sayılmaz', () => {
  const result = calculateDeterministicMatch(emptyCv(), [requirement('React')], {
    projects: [{ title: 'Portfolio', technologies: ['React'] }], certificates: [{ name: 'Cloud Certificate' }]
  }, { description: 'Relevant project experience and certification required.' });
  assert.equal(result.categoryScores.projectsAndCertificates, 100);
  assert.equal(result.matchedSkills.length, 1);
  assert.equal(result.score, 100);
});

test('yüzde sınırları 0 ile 100 arasındadır ve kullanıcı eklediği doğrulanmamış beceri sayılmaz', () => {
  const zero = calculateDeterministicMatch(emptyCv(), [requirement('React')]);
  const hundred = calculateDeterministicMatch({ ...emptyCv(), skills: [{ name: 'React', standardizedName: 'React', category: 'Frontend', evidenceText: 'CV satırı', confidence: 1 }] }, [requirement('React')]);
  assert.equal(zero.score, 0); assert.equal(hundred.score, 100);
  const manualOnly = calculateDeterministicMatch(emptyCv(), [requirement('React')], { cvSkills: [{ name: 'React', source: 'USER_ADDED' }] });
  assert.equal(manualOnly.score, 0);
  assert.ok([zero.score, hundred.score, manualOnly.score].every(score => score! >= 0 && score! <= 100));
});

function replaceMethod(target: any, method: string, implementation: (...args: any[]) => any) {
  const original = target[method];
  target[method] = implementation;
  return () => { target[method] = original; };
}

function fakeOwnedCv(userId: string) {
  return {
    id: 'owned-cv', userId, analysisStatus: 'COMPLETED',
    aiAnalyses: [{ status: 'COMPLETED', rawResponse: emptyCv() }],
    cvSkills: [], projects: [], experiences: [], educations: [], certificates: []
  };
}
function fakeJob() {
  return { id: 'active-job', status: 'ACTIVE', title: 'Frontend', description: '', experienceLevel: 'Junior', jobSkills: [{ skill: { name: 'React', standardizedName: 'React' }, requiredLevel: 'Intermediate', importance: 'HIGH' }] };
}

test('CV bulunmayan kullanıcı için analiz başlatılmaz', async () => {
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async () => null);
  const restoreJob = replaceMethod(prisma.job as any, 'findUnique', async () => fakeJob());
  const restoreSkills = replaceMethod(prisma.skill as any, 'findMany', async () => []);
  const originalAi = AiService.analyzeJobMatch;
  (AiService as any).analyzeJobMatch = async () => { throw new Error('Should not be called'); };
  try {
    await assert.rejects(MatchService.analyzeMatch('no-cv-user', 'active-job'), (error: any) => error.statusCode === 409);
  } finally {
    restoreCv(); restoreJob(); restoreSkills(); (AiService as any).analyzeJobMatch = originalAi;
  }
});

test('CV sorgusu isteği yapan userId ile sınırlandırılır; başka kullanıcının CVsi alınmaz', async () => {
  let queriedUserId = '';
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async (args: any) => {
    queriedUserId = args.where.userId;
    return queriedUserId === 'owner' ? fakeOwnedCv('owner') : null;
  });
  const restoreJob = replaceMethod(prisma.job as any, 'findUnique', async () => fakeJob());
  const restoreSkills = replaceMethod(prisma.skill as any, 'findMany', async () => []);
  try {
    await assert.rejects(MatchService.analyzeMatch('attacker', 'active-job'), (error: any) => error.statusCode === 409);
    assert.equal(queriedUserId, 'attacker');
  } finally { restoreCv(); restoreJob(); restoreSkills(); }
});

test('Gemini kota/bağlantı hatasında deterministik beceri karşılaştırması kaydedilir', async () => {
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async () => fakeOwnedCv('owner'));
  const restoreJob = replaceMethod(prisma.job as any, 'findUnique', async () => fakeJob());
  const restoreSkills = replaceMethod(prisma.skill as any, 'findMany', async () => []);
  const restoreUpdate = replaceMethod(prisma.matchResult as any, 'updateMany', async () => ({ count: 0 }));
  const restoreUpsert = replaceMethod(prisma.matchResult as any, 'upsert', async (args: any) => ({ userId: 'owner', jobId: 'active-job', score: args.create.score, aiSummary: args.create.aiSummary }));
  const originalAi = AiService.analyzeJobMatch;
  (AiService as any).analyzeJobMatch = async () => { throw { statusCode: 502, message: 'Gemini quota unavailable' }; };
  try {
    const result = await MatchService.analyzeMatch('owner', 'active-job');
    assert.equal(result.aiStatus, 'unavailable');
    assert.equal(result.analysis?.score, 0);
    assert.equal(result.analysis?.unverifiedSkills[0].name, 'React');
  } finally {
    restoreCv(); restoreJob(); restoreSkills(); restoreUpdate(); restoreUpsert(); (AiService as any).analyzeJobMatch = originalAi;
  }
});

test('aynı kullanıcı ve ilan için başarılı analiz mevcut tekil MatchResult kaydını upsert eder', async () => {
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async () => fakeOwnedCv('owner'));
  const restoreJob = replaceMethod(prisma.job as any, 'findUnique', async () => fakeJob());
  const restoreSkills = replaceMethod(prisma.skill as any, 'findMany', async () => []);
  let upsertArgs: any;
  const restoreUpsert = replaceMethod(prisma.matchResult as any, 'upsert', async (args: any) => {
    upsertArgs = args;
    return { userId: 'owner', jobId: 'active-job', score: args.create.score, aiSummary: args.create.aiSummary };
  });
  const originalAi = AiService.analyzeJobMatch;
  (AiService as any).analyzeJobMatch = async () => { throw { statusCode: 502, message: 'provider unavailable' }; };
  try {
    const result = await MatchService.analyzeMatch('owner', 'active-job');
    assert.deepEqual(upsertArgs.where.userId_jobId, { userId: 'owner', jobId: 'active-job' });
    assert.equal(JSON.parse(upsertArgs.create.aiSummary).cvId, 'owned-cv');
    assert.equal(JSON.parse(upsertArgs.create.aiSummary).algorithmVersion, 3);
    assert.equal(result.analysis?.score, 0);
  } finally { restoreCv(); restoreJob(); restoreSkills(); restoreUpsert(); (AiService as any).analyzeJobMatch = originalAi; }
});

test('legacy match result without the current evidence rules is not shown as a current analysis', async () => {
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async () => ({ id: 'owned-cv', analysisStatus: 'COMPLETED' }));
  const restoreMatches = replaceMethod(prisma.matchResult as any, 'findMany', async () => [{ jobId: 'active-job', aiSummary: JSON.stringify({ cvId: 'owned-cv', analysis: {} }) }]);
  try {
    assert.deepEqual(await MatchService.getMatchesForUser('owner'), []);
  } finally { restoreCv(); restoreMatches(); }
});

test('başarısız deterministik analiz eski MatchResult kaydını işlem durumuyla ezmez', async () => {
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async () => fakeOwnedCv('owner'));
  const restoreJob = replaceMethod(prisma.job as any, 'findUnique', async () => ({ ...fakeJob(), description: '', jobSkills: [] }));
  const restoreSkills = replaceMethod(prisma.skill as any, 'findMany', async () => []);
  let wrote = false;
  const restoreUpsert = replaceMethod(prisma.matchResult as any, 'upsert', async () => { wrote = true; });
  const restoreUpdateMany = replaceMethod(prisma.matchResult as any, 'updateMany', async () => { wrote = true; });
  try {
    await assert.rejects(MatchService.analyzeMatch('owner', 'active-job'), (error: any) => error.statusCode === 422);
    assert.equal(wrote, false);
  } finally { restoreCv(); restoreJob(); restoreSkills(); restoreUpsert(); restoreUpdateMany(); }
});
