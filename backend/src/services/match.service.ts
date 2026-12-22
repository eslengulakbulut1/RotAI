import { prisma } from '../config/prisma';
import { AiService, cvAnalysisResultSchema, jobMatchResultSchema, type CvAnalysisOutput, type JobMatchAnalysis } from './ai.service';

const includeJob = { job: { include: { company: true, jobSkills: { include: { skill: true } } } } } as const;
const importanceWeight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
export const MATCH_ALGORITHM_VERSION = 4;
export const MATCH_WEIGHTS = { technicalSkills: 60, experience: 20, education: 10, projectsAndCertificates: 10 } as const;

function parseStoredAnalysis(value: unknown) {
  const parsed = cvAnalysisResultSchema.safeParse(value);
  if (!parsed.success) throw { statusCode: 409, message: 'CV analiziniz eski veya eksik. Önce CV analizinizi yeniden çalıştırın.' };
  return parsed.data;
}

function normalizeSkill(value: string) {
  const normalized = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\+/g, ' plus ').replace(/#/g, ' sharp ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  const alias: Record<string, string> = {
    js: 'javascript', 'java script': 'javascript', ts: 'typescript', 'type script': 'typescript',
    nodejs: 'node js', 'node js': 'node js', 'react js': 'react', reactjs: 'react',
    'next js': 'nextjs', postgres: 'postgresql', 'postgre sql': 'postgresql', 'tailwind css': 'tailwind'
  };
  return alias[normalized] || normalized;
}

export type MatchEvidenceSource = 'CV_SKILL' | 'PROJECT_TECHNOLOGY' | 'PROJECT_DESCRIPTION' | 'PROJECT_SOURCE' | 'EXPERIENCE_DESCRIPTION' | 'EXPERIENCE_SOURCE' | 'EDUCATION' | 'CERTIFICATE' | 'CV_ANALYSIS';
export type MatchEvidence = { source: MatchEvidenceSource; title?: string; evidence: string };
export type MatchEvidenceData = {
  cvSkills?: Array<{ name: string; standardizedName?: string | null; evidenceText?: string | null; source?: string }>;
  projects?: Array<{ title: string; technologies: unknown; description?: string | null; sourceSnippet?: string | null }>;
  experiences?: Array<{ position: string; company?: string; description?: string | null; sourceSnippet?: string | null; startDate?: Date | string | null; endDate?: Date | string | null; isCurrent?: boolean; durationMonths?: number | null }>;
  educations?: Array<{ school: string; department: string; degree?: string | null; sourceSnippet?: string | null }>;
  certificates?: Array<{ name: string; issuer?: string | null; sourceSnippet?: string | null }>;
};
export type MatchRequirement = { name: string; standardizedName?: string | null; requiredLevel: string; importance: string; requirementType?: 'REQUIRED' | 'PREFERRED'; source?: 'JOB_SKILL' | 'JOB_DESCRIPTION' };
type WeightedSkill = { name: string; requirement: string; importance: string; requirementType: 'REQUIRED' | 'PREFERRED'; weight: number; source: 'JOB_SKILL' | 'JOB_DESCRIPTION'; cvEvidence: string | null; evidenceSources: MatchEvidence[] };

const domainKeywords: Record<string, string[]> = {
  'İnsan Kaynakları': ['insan kaynaklari', 'ik uzman', 'ik yonet', 'recruiter', 'recruitment', 'talent acquisition', 'bordro', 'puantaj', 'ise alim', 'organizasyonel gelisim'],
  'Yazılım ve Yapay Zekâ': [' yazilim ', 'software', 'developer', 'programming', 'python', 'javascript', 'typescript', 'react', 'machine learning', 'makine ogrenmesi', ' yapay zeka ', ' ai ', 'veri bilimi', 'data science', 'backend', 'frontend', 'devops'],
  'Finans ve Muhasebe': ['muhasebe', 'accounting', 'finans', 'finance', 'mali musavir', 'denetim', 'audit', 'banka'],
  Pazarlama: ['pazarlama', 'marketing', 'seo', 'sosyal medya', 'icerik yonetimi', 'brand manager'],
  Satış: ['satis', 'sales', 'business development', 'account executive', 'musteri temsilci'],
  'Üretim ve Makine': ['makine muhendis', 'uretim', 'imalat', 'manufacturing', 'mekatronik', 'cad', 'solidworks', 'bakim muhendis']
};

function classifyDomain(text: string) {
  const normalized = ` ${text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  const scores = Object.entries(domainKeywords).map(([domain, keywords]) => ({ domain, score: keywords.filter(keyword => normalized.includes(keyword)).length }));
  return scores.sort((a, b) => b.score - a.score)[0]?.score ? scores.sort((a, b) => b.score - a.score)[0].domain : null;
}

function assessDomainMismatch(cv: CvAnalysisOutput, job?: { title?: string; description?: string }) {
  const candidateDomain = classifyDomain([
    ...cv.skills.map(item => `${item.name} ${item.standardizedName} ${item.category}`),
    ...cv.experiences.map(item => `${item.position} ${item.description}`),
    ...cv.educations.map(item => `${item.department} ${item.degree || ''}`),
    ...cv.projects.map(item => `${item.title} ${item.description || ''} ${item.technologies.join(' ')}`),
    ...cv.certificates.map(item => `${item.name} ${item.issuer || ''}`)
  ].join(' '));
  const jobDomain = classifyDomain(`${job?.title || ''} ${job?.description || ''}`);
  const isMismatch = Boolean(candidateDomain && jobDomain && candidateDomain !== jobDomain);
  return { isMismatch, candidateDomain, jobDomain, message: isMismatch ? `CV'niz ${candidateDomain} odaklı, bu ilan ise ${jobDomain} alanındadır.` : null };
}

function containsSkillPhrase(text: string, names: string[]) {
  const normalizeText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\+/g, ' plus ').replace(/#/g, ' sharp ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  const normalizedText = ` ${normalizeText(text)} `;
  const variants = new Set<string>();
  for (const name of names) {
    const phrase = normalizeText(name);
    if (phrase) variants.add(phrase);
    const canonical = normalizeSkill(name);
    const group: Record<string, string[]> = {
      javascript: ['javascript', 'java script', 'js'], typescript: ['typescript', 'type script', 'ts'],
      react: ['react', 'react js', 'reactjs'], nextjs: ['nextjs', 'next js'],
      tailwind: ['tailwind', 'tailwind css'], postgresql: ['postgresql', 'postgres', 'postgre sql'],
      'node js': ['nodejs', 'node js'], 'c sharp': ['c sharp', 'c#'], 'c plus plus': ['c plus plus', 'c++']
    };
    (group[canonical] || []).forEach(variant => variants.add(normalizeText(variant)));
  }
  return [...variants].some(phrase => normalizedText.includes(` ${phrase} `));
}

function normalizeTechnologyList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  if (typeof value === 'string') {
    try { const parsed: unknown = JSON.parse(value); return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []; }
    catch { return []; }
  }
  return [];
}

export function extractDescriptionRequirements(description: string, knownSkills: Array<{ name: string; standardizedName?: string | null }>, structured: MatchRequirement[]) {
  const existing = new Set(structured.map(item => normalizeSkill(item.standardizedName || item.name)));
  const requirements: MatchRequirement[] = [...structured.map(item => ({ ...item, source: 'JOB_SKILL' as const }))];
  let inRequirementSection = false;
  const lines = description.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) { inRequirementSection = false; continue; }
    if (/\b(responsibilities|responsibilities include|görev ve sorumluluklar|sorumluluklar)\b/i.test(line)) inRequirementSection = false;
    const heading = /\b(requirements?|qualifications?|aranan nitelikler|gereksinimler|beklenen yetkinlikler)\b/i.test(line);
    if (heading) inRequirementSection = true;
    const explicitRequirement = /\b(required|required skill|must have|experience (?:with|in)|proficient|knowledge of|aranan|gerekli|gereklidir|zorunlu|tercihen|deneyim|tecrübe|yetkinlik)\b/i.test(line);
    const negated = /\b(not required|not necessary|aranmıyor|gerekli değil|zorunlu değil|tercih edilmez)\b/i.test(line);
    if (negated || (!inRequirementSection && !explicitRequirement)) continue;
    for (const skill of knownSkills) {
      const canonical = normalizeSkill(skill.standardizedName || skill.name);
      if (!canonical || existing.has(canonical) || !containsSkillPhrase(line, [skill.name, skill.standardizedName || ''])) continue;
      existing.add(canonical);
      const preferred = /\b(preferred|preferably|nice to have|tercihen|avantaj)\b/i.test(line);
      requirements.push({ name: skill.name, standardizedName: skill.standardizedName, requiredLevel: 'İlan açıklamasında açıkça belirtilmiş', importance: preferred ? 'LOW' : 'MEDIUM', requirementType: preferred ? 'PREFERRED' : 'REQUIRED', source: 'JOB_DESCRIPTION' });
    }
  }
  return requirements;
}

function requirementEvidence(cv: CvAnalysisOutput, sources: MatchEvidenceData, req: { name: string; standardizedName?: string | null }): MatchEvidence[] {
  const key = normalizeSkill(req.standardizedName || req.name);
  const names = [req.name, req.standardizedName || ''];
  const found: MatchEvidence[] = [];
  const add = (source: MatchEvidenceSource, title: string | undefined, evidence: string | null | undefined) => {
    if (!evidence?.trim()) return;
    const normalizedEvidence = evidence.trim();
    if (!found.some(item => item.source === source && item.title === title && item.evidence === normalizedEvidence)) found.push({ source, ...(title ? { title } : {}), evidence: normalizedEvidence });
  };

  for (const skill of cv.skills) {
    if ([skill.name, skill.standardizedName].some(name => normalizeSkill(name) === key)) add('CV_ANALYSIS', skill.section || 'CV analizi', skill.evidenceText);
  }
  for (const skill of sources.cvSkills || []) {
    if (skill.source === 'USER_ADDED') continue;
    if ([skill.name, skill.standardizedName || ''].some(name => normalizeSkill(name) === key)) add('CV_SKILL', skill.name, skill.evidenceText || skill.name);
  }
  for (const project of sources.projects || []) {
    for (const technology of normalizeTechnologyList(project.technologies)) {
      if (containsSkillPhrase(technology, names)) add('PROJECT_TECHNOLOGY', project.title, `${project.title} — Teknolojiler: ${technology}`);
    }
    if (containsSkillPhrase(project.description || '', names)) add('PROJECT_DESCRIPTION', project.title, project.description);
    if (containsSkillPhrase(project.sourceSnippet || '', names)) add('PROJECT_SOURCE', project.title, project.sourceSnippet);
  }
  for (const experience of sources.experiences || []) {
    const title = `${experience.position}${experience.company ? ` — ${experience.company}` : ''}`;
    if (containsSkillPhrase(experience.description || '', names)) add('EXPERIENCE_DESCRIPTION', title, experience.description);
    if (containsSkillPhrase(experience.sourceSnippet || '', names)) add('EXPERIENCE_SOURCE', title, experience.sourceSnippet);
  }
  for (const education of sources.educations || []) {
    const title = `${education.degree || ''} ${education.department} — ${education.school}`.trim();
    if (containsSkillPhrase(`${education.degree || ''} ${education.department} ${education.school}`, names)) add('EDUCATION', title, education.sourceSnippet || title);
    else if (containsSkillPhrase(education.sourceSnippet || '', names)) add('EDUCATION', title, education.sourceSnippet);
  }
  for (const certificate of sources.certificates || []) {
    const title = certificate.issuer ? `${certificate.name} — ${certificate.issuer}` : certificate.name;
    if (containsSkillPhrase(`${certificate.name} ${certificate.issuer || ''}`, names)) add('CERTIFICATE', title, certificate.sourceSnippet || title);
    else if (containsSkillPhrase(certificate.sourceSnippet || '', names)) add('CERTIFICATE', title, certificate.sourceSnippet);
  }
  return found;
}

export function calculateDeterministicMatch(
  cv: CvAnalysisOutput,
  requirements: MatchRequirement[],
  sources: MatchEvidenceData = {},
  job?: { description?: string; experienceLevel?: string; title?: string }
) {
  const uniqueRequirements = new Map<string, typeof requirements[number]>();
  for (const requirement of requirements) {
    const key = normalizeSkill(requirement.standardizedName || requirement.name);
    if (!key) continue;
    const previous = uniqueRequirements.get(key);
    if (!previous || (importanceWeight[requirement.importance] || 1) > (importanceWeight[previous.importance] || 1)) uniqueRequirements.set(key, requirement);
  }
  const skills: WeightedSkill[] = [...uniqueRequirements.values()].map(req => {
    const evidenceSources = requirementEvidence(cv, sources, req);
    return {
      name: req.name, requirement: req.requiredLevel, importance: req.importance, source: req.source || 'JOB_SKILL',
      requirementType: req.requirementType || (req.importance === 'HIGH' ? 'REQUIRED' : 'PREFERRED'),
      weight: importanceWeight[req.importance] || 1,
      cvEvidence: evidenceSources[0]?.evidence || null, evidenceSources
    };
  });
  const matchedSkills = skills.filter(skill => skill.evidenceSources.length > 0).map(skill => ({
    name: skill.name, cvEvidence: skill.cvEvidence!, evidenceSources: skill.evidenceSources, requirement: skill.requirement, importance: skill.importance, requirementSource: skill.source, requirementType: skill.requirementType
  }));
  const unverifiedSkills = skills.filter(skill => skill.evidenceSources.length === 0).map(skill => ({
    name: skill.name, status: 'CV’de belirtilmemiş' as const, requirement: skill.requirement, importance: skill.importance, requirementSource: skill.source,
    requirementType: skill.requirementType,
    reason: `${skill.requirement} düzeyi ilan gereksinimi; CV becerileri, projeleri, deneyimi, eğitimi ve sertifikalarında bu beceri için açık kanıt bulunamadı.`,
    suggestion: `Bu beceri deneyiminiz varsa CV'nize doğrulanabilir bir örnek ekleyin; yoksa ${skill.name} ile küçük, tamamlanmış bir uygulama projesi geliştirmeyi değerlendirin.`
  }));
  const totalWeight = skills.reduce((sum, skill) => sum + skill.weight, 0);
  const matchedWeight = skills.filter(skill => skill.cvEvidence).reduce((sum, skill) => sum + skill.weight, 0);
  const technicalScore = totalWeight ? Math.round(matchedWeight * 100 / totalWeight) : null;
  const explicitYears = job?.description?.match(/(?:at least|minimum|min\.?|en az|minimum)\s*(\d+)\s*(?:\+\s*)?(?:years?|yıl)/i) || job?.description?.match(/(\d+)\s*\+?\s*(?:years?|yıl)\s*(?:of\s*)?(?:professional\s*)?(?:experience|deneyim|tecrübe)/i);
  const levelYears: Record<string, number> = { junior: 0, entry: 0, mid: 2, intermediate: 2, senior: 5, lead: 5, expert: 5 };
  const levelText = (job?.experienceLevel || '').toLowerCase();
  const inferredLevelYears = Object.entries(levelYears).find(([key]) => levelText.includes(key))?.[1];
  const minimumYears = (explicitYears ? Number(explicitYears[1]) : inferredLevelYears) ?? 0;
  const experienceRequired = Number.isFinite(minimumYears) && minimumYears > 0;
  const validExperience = [...(sources.experiences || [])];
  for (const item of cv.experiences) {
    const existing = validExperience.find(e => `${e.position}|${e.company || ''}`.toLowerCase() === `${item.position}|${item.company || ''}`.toLowerCase());
    if (existing) {
      existing.durationMonths ??= item.durationMonths;
      existing.sourceSnippet ??= item.sourceSnippet;
      existing.description ||= item.description;
    } else {
      validExperience.push({ position: item.position, company: item.company, description: item.description, sourceSnippet: item.sourceSnippet, isCurrent: item.isCurrent, durationMonths: item.durationMonths });
    }
  }
  const experienceTerms = [...skills.map(skill => skill.name), ...(job?.title || '').split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 3)];
  const relevantExperience = validExperience.filter(experience => containsSkillPhrase(`${experience.position} ${experience.description || ''} ${experience.sourceSnippet || ''}`, experienceTerms));
  let experienceScore: number | null = null;
  if (experienceRequired && relevantExperience.length && relevantExperience.some(e => e.startDate)) {
    const now = Date.now();
    const intervals = relevantExperience.flatMap(e => {
      const start = e.startDate ? new Date(e.startDate).getTime() : NaN;
      const end = e.isCurrent ? now : e.endDate ? new Date(e.endDate).getTime() : NaN;
      return Number.isFinite(start) && Number.isFinite(end) && end >= start ? [[start, end] as [number, number]] : [];
    }).sort((a,b) => a[0]-b[0]);
    let totalMs = 0; let start = 0; let end = 0;
    for (const span of intervals) { if (!totalMs) [start,end] = span; else if (span[0] <= end) end = Math.max(end, span[1]); else { totalMs += end-start; [start,end] = span; } }
    if (intervals.length) { totalMs += end-start; experienceScore = Math.min(100, Math.round((totalMs / (365.25*86400000)) / minimumYears * 100)); }
  }
  if (experienceRequired && experienceScore === null && relevantExperience.length) {
    const months = relevantExperience.reduce((sum, item) => sum + (item.durationMonths || 0), 0);
    if (months > 0) experienceScore = Math.min(100, Math.round((months / 12) / minimumYears * 100));
  }
  const educationRequirement = job?.description?.match(/(?:bachelor(?:'s)?|bachelor|lisans|master(?:'s)?|yüksek lisans|phd|doctorate|doktora|associate degree|ön lisans)/i)?.[0];
  const degreeRank = (value: string) => /phd|doctorate|doktora/i.test(value) ? 5 : /master|yüksek lisans/i.test(value) ? 4 : /bachelor|lisans/i.test(value) ? 3 : /associate|ön lisans/i.test(value) ? 2 : /high school|lise/i.test(value) ? 1 : 0;
  const educationRanks = [...cv.educations.map(e => `${e.degree || ''} ${e.department}`), ...(sources.educations || []).map(e => `${e.degree || ''} ${e.department}`)].map(degreeRank).filter(rank => rank > 0);
  const educationScore = educationRequirement && educationRanks.length ? Math.max(...educationRanks) >= degreeRank(educationRequirement) ? 100 : 0 : null;
  const matchedEvidence = skills.filter(s => s.evidenceSources.length).length;
  const projectCriterion = /\b(portfolio|project experience|relevant projects|projeleriniz|proje deneyimi|portföy)\b/i.test(job?.description || '');
  const certificateCriterion = /\b(certification|certificate|sertifika|sertifikasyon)\b/i.test(job?.description || '');
  const jobTerms = [...new Set([...skills.map(skill => skill.name), ...(job?.title || '').split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 3)])];
  const projects = [...cv.projects.map(item => ({ title: item.title, text: `${item.title} ${item.description || ''} ${item.technologies.join(' ')} ${item.sourceSnippet}` })), ...(sources.projects || []).map(item => ({ title: item.title, text: `${item.title} ${normalizeTechnologyList(item.technologies).join(' ')} ${item.description || ''} ${item.sourceSnippet || ''}` }))];
  const certificates = [...cv.certificates.map(item => ({ title: item.name, text: `${item.name} ${item.issuer || ''} ${item.sourceSnippet}` })), ...(sources.certificates || []).map(item => ({ title: item.name, text: `${item.name} ${item.issuer || ''} ${item.sourceSnippet || ''}` }))];
  const artifactRelevance = (artifacts: Array<{ text: string }>) => artifacts.length ? Math.round(artifacts.reduce((sum, artifact) => sum + (jobTerms.length ? jobTerms.filter(term => containsSkillPhrase(artifact.text, [term])).length / jobTerms.length * 100 : 0), 0) / artifacts.length) : null;
  const artifactParts = [
    ...(projectCriterion && projects.length ? [artifactRelevance(projects)!] : []),
    ...(certificateCriterion && certificates.length ? [artifactRelevance(certificates)!] : [])
  ];
  const artifactScore = artifactParts.length ? Math.round(artifactParts.reduce((sum, value) => sum + value, 0) / artifactParts.length) : null;
  const categories = [
    { key: 'technicalSkills', label: 'Teknik beceri', weight: MATCH_WEIGHTS.technicalSkills, score: technicalScore },
    { key: 'experience', label: 'Deneyim', weight: MATCH_WEIGHTS.experience, score: experienceScore },
    { key: 'education', label: 'Eğitim', weight: MATCH_WEIGHTS.education, score: educationScore },
    { key: 'projectsAndCertificates', label: 'Proje ve sertifika', weight: MATCH_WEIGHTS.projectsAndCertificates, score: artifactScore }
  ];
  const categoryScores = { technicalSkills: technicalScore, experience: experienceScore, education: educationScore, projectsAndCertificates: artifactScore };
  const applicableWeight = categories.reduce((sum, c) => sum + (c.score === null ? 0 : c.weight), 0);
  const score = applicableWeight ? Math.round(categories.reduce((sum,c) => sum + (c.score === null ? 0 : c.score*c.weight),0) / applicableWeight) : null;
  const missingRequiredSkills = skills.filter(s => !s.cvEvidence && s.requirementType === 'REQUIRED');
  const missingPreferredSkills = skills.filter(s => !s.cvEvidence && s.requirementType === 'PREFERRED');
  return {
    skills, matchedSkills, unverifiedSkills, missingRequiredSkills, missingPreferredSkills, score,
    categoryScores: { technicalSkills: technicalScore, experience: experienceScore, education: educationScore, projectsAndCertificates: artifactScore },
    domainMismatch: assessDomainMismatch(cv, job),
    experienceAssessment: !experienceRequired ? 'İlanda açık minimum deneyim süresi yok; deneyim puana katılmadı.' : experienceScore === null ? 'İş kriterleriyle ilişkilendirilebilen doğrulanabilir profesyonel deneyim/süre bilgisi bulunamadı; bu alan bilinmiyor.' : `İstenen minimum ${minimumYears} yıl için ilgili CV deneyimleri ve doğrulanabilir tarihler/süreler değerlendirildi. Projeler profesyonel deneyime eklenmedi.`,
    educationAssessment: !educationRequirement ? 'İlanda açık eğitim şartı yok; eğitim puana katılmadı.' : educationScore === null ? 'CV’de eğitim bilgisi bulunamadı; bu alan bilinmiyor.' : `İlanın belirttiği “${educationRequirement}” şartı CV eğitim kayıtlarıyla ${educationScore ? 'karşılanıyor' : 'doğrulanamadı'}.`,
    strengths: matchedSkills.map(s => `${s.name} ${s.evidenceSources.map(e => e.source).join(', ')} kaynağıyla doğrulandı.`),
    weaknesses: missingRequiredSkills.map(s => `${s.name} zorunlu becerisi CV’de doğrulanamadı.`),
    recommendations: missingPreferredSkills.map(s => `${s.name} tercih edilen becerisi için CV’ye kanıt eklemeyi değerlendirin.`),
    scoreBreakdown: { method: 'Ağırlıklı, uygulanabilir kriterler; kanıtı/ilan şartı olmayan kategoriler toplam puanda bilinmiyor olarak dışarıda bırakılır', matchedWeight, totalWeight, matchedCount: matchedSkills.length, requirementCount: skills.length, structuredRequirementCount: skills.filter(skill => skill.source === 'JOB_SKILL').length, descriptionRequirementCount: skills.filter(skill => skill.source === 'JOB_DESCRIPTION').length, weights: { HIGH: 3, MEDIUM: 2, LOW: 1 }, categoryWeights: MATCH_WEIGHTS, categoryScores, applicableWeight },
    rationale: totalWeight
      ? `Genel puan, mevcut iş kriterleri arasında ${MATCH_WEIGHTS.technicalSkills}/${MATCH_WEIGHTS.experience}/${MATCH_WEIGHTS.education}/${MATCH_WEIGHTS.projectsAndCertificates} ağırlıklarıyla hesaplandı. CV’de bulunmayan veri başarısız sayılmadı; bilinmeyen kategoriler kalan ağırlığa göre yeniden ölçeklendi. Teknik becerilerde HIGH=3, MEDIUM=2, LOW=1 korunur. Aynı beceri farklı CV kaynaklarından gelse de puanı bir kez etkiler; manuel eklenmiş, CV ile kanıtlanmamış beceriler kullanılmaz.`
    : 'İlanda ölçülebilir kriter veya CV’de doğrulanabilir veri bulunmadığından karşılaştırılabilir bir yüzde hesaplanamadı.'
  };
}

function deterministicNarrative(cv: CvAnalysisOutput, matched: ReturnType<typeof calculateDeterministicMatch>['matchedSkills'], missing: ReturnType<typeof calculateDeterministicMatch>['unverifiedSkills']): Pick<JobMatchAnalysis, 'experienceAssessment' | 'educationAssessment' | 'certificateAssessment' | 'strengths' | 'weaknesses' | 'recommendations'> {
  const experiences = cv.experiences.map(item => `${item.position}${item.company ? ` — ${item.company}` : ''}: ${item.sourceSnippet}`).slice(0, 3);
  const projects = cv.projects.map(item => `${item.title}${item.sourceSnippet ? `: ${item.sourceSnippet}` : ''}`).slice(0, 3);
  return {
    experienceAssessment: experiences.length || projects.length
      ? `CV'de bulunan deneyimler: ${experiences.join(' | ') || 'yok'}. Projeler: ${projects.join(' | ') || 'yok'}. İlan görevleriyle ilişki AI açıklaması olmadan ayrıca yorumlanmadı.`
      : 'CV analizinde deneyim veya proje kaydı bulunamadı; bu durum adayda deneyim olmadığı anlamına gelmez.',
    educationAssessment: cv.educations.length ? `CV'de ${cv.educations.map(item => `${item.degree || ''} ${item.department} — ${item.school}`).join('; ')} kayıtlı. İlanda yapılandırılmış eğitim gereksinimi yok.` : 'CV analizinde eğitim kaydı doğrulanamadı; ilanda yapılandırılmış eğitim koşulu yok.',
    certificateAssessment: cv.certificates.length ? `CV'de ${cv.certificates.map(item => item.name).join(', ')} sertifika(ları) kayıtlı. İlanda yapılandırılmış sertifika gereksinimi yok.` : 'CV analizinde sertifika kaydı doğrulanamadı; ilanda yapılandırılmış sertifika koşulu yok.',
    strengths: matched.length ? matched.map(skill => `${skill.name} CV'de kanıtlandı: ${skill.cvEvidence}`) : [],
    weaknesses: missing.map(skill => `${skill.name}: CV üzerinden doğrulanamadı (${skill.importance} önem).`),
    recommendations: missing.map(skill => skill.suggestion)
  };
}

function withAnalysis<T extends { aiSummary: string }>(match: T) {
  let analysis: JobMatchAnalysis | null = null;
  let sourceCvId: string | null = null;
  let aiStatus: 'available' | 'unavailable' = 'unavailable';
  let scoreBreakdown: ReturnType<typeof calculateDeterministicMatch>['scoreBreakdown'] | null = null;
  try {
    const saved = JSON.parse(match.aiSummary);
    const parsed = jobMatchResultSchema.safeParse(saved?.analysis);
    if (saved?.algorithmVersion === MATCH_ALGORITHM_VERSION && typeof saved?.cvId === 'string' && parsed.success) {
      sourceCvId = saved.cvId; analysis = parsed.data;
      aiStatus = saved.aiStatus === 'available' ? 'available' : 'unavailable';
      scoreBreakdown = saved.scoreBreakdown || null;
    }
  } catch { /* Older stored records are intentionally not shown as current verified results. */ }
  return { ...match, analysis, sourceCvId, aiStatus, scoreBreakdown };
}

export class MatchService {
  static async getEmployerJobCandidates(userId: string, jobId: string) {
    const job = await prisma.job.findFirst({
      where: { id: jobId, company: { userId } },
      include: { jobSkills: { include: { skill: true } } }
    });
    if (!job) throw { statusCode: 404, message: 'İş ilanı bulunamadı.' };

    const [applications, knownSkills] = await Promise.all([
      prisma.application.findMany({
        where: { jobId, job: { company: { userId } } },
        orderBy: { appliedAt: 'desc' },
        include: {
          user: { include: { profile: true, cvs: { take: 1, orderBy: { uploadedAt: 'desc' }, include: {
            aiAnalyses: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1 },
            cvSkills: { include: { skill: true } }, projects: true, experiences: true, educations: true, certificates: true
          } } } }
        }
      }),
      prisma.skill.findMany({ select: { name: true, standardizedName: true } })
    ]);
    const requirements = extractDescriptionRequirements(job.description, knownSkills, job.jobSkills.map(item => ({
      name: item.skill.name, standardizedName: item.skill.standardizedName, requiredLevel: item.requiredLevel, importance: item.importance
    })));

    return applications.map(application => {
      const cv = application.user.cvs[0];
      const stored = cv?.aiAnalyses[0]?.rawResponse;
      if (!cv || cv.analysisStatus !== 'COMPLETED' || !stored) {
        return { applicationId: application.id, userId: application.userId, status: application.status, autoApplied: application.autoApplied, appliedAt: application.appliedAt, coverNote: application.coverNote, profile: application.user.profile, email: application.user.email, cvStatus: cv?.analysisStatus || 'MISSING', cvFileName: cv?.fileName || null, analysis: null };
      }
      try {
        const baseAnalysis = parseStoredAnalysis(stored);
        const result = calculateDeterministicMatch(baseAnalysis, requirements, {
          cvSkills: cv.cvSkills.map(item => ({ name: item.skill.name, standardizedName: item.skill.standardizedName, evidenceText: item.evidenceText, source: item.source })),
          projects: cv.projects, experiences: cv.experiences, educations: cv.educations, certificates: cv.certificates
        }, { description: job.description, experienceLevel: job.experienceLevel, title: job.title });
        return { applicationId: application.id, userId: application.userId, status: application.status, autoApplied: application.autoApplied, appliedAt: application.appliedAt, coverNote: application.coverNote, profile: application.user.profile, email: application.user.email, cvStatus: cv.analysisStatus, cvFileName: cv.fileName, analysis: { ...result, missingSkills: result.unverifiedSkills } };
      } catch {
        return { applicationId: application.id, userId: application.userId, status: application.status, autoApplied: application.autoApplied, appliedAt: application.appliedAt, coverNote: application.coverNote, profile: application.user.profile, email: application.user.email, cvStatus: 'FAILED', cvFileName: cv.fileName, analysis: null };
      }
    });
  }

  static async getMatchesForUser(userId: string) {
    const cv = await prisma.cV.findFirst({ where: { userId }, orderBy: { uploadedAt: 'desc' }, select: { id: true, analysisStatus: true } });
    if (!cv || cv.analysisStatus !== 'COMPLETED') return [];
    const matches = await prisma.matchResult.findMany({ where: { userId }, orderBy: { score: 'desc' }, include: includeJob });
    return matches.map(withAnalysis).filter(match => match.analysis !== null && match.sourceCvId === cv.id);
  }

  static async getMatchForJob(userId: string, jobId: string) {
    const [cv, match] = await Promise.all([
      prisma.cV.findFirst({ where: { userId }, orderBy: { uploadedAt: 'desc' }, select: { id: true, analysisStatus: true } }),
      prisma.matchResult.findUnique({ where: { userId_jobId: { userId, jobId } }, include: includeJob })
    ]);
    if (!cv || cv.analysisStatus !== 'COMPLETED') throw { statusCode: 409, message: 'Son CV analizi tamamlanmadığı için kayıtlı uyum sonucu gösterilemiyor.' };
    if (!match) throw { statusCode: 404, message: 'Bu ilan için henüz uyum analizi yapılmadı.' };
    const result = withAnalysis(match);
    if (!result.analysis || result.sourceCvId !== cv.id) throw { statusCode: 404, message: 'Bu ilan için güncel CV üzerinden doğrulanmış uyum analizi yok. Yeniden analiz başlatın.' };
    return result;
  }

  static async analyzeMatch(userId: string, jobId: string) {
    const [cv, job, knownSkills] = await Promise.all([
      prisma.cV.findFirst({
        where: { userId }, orderBy: { uploadedAt: 'desc' },
        include: {
          aiAnalyses: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1 },
          cvSkills: { include: { skill: true } }, projects: true, experiences: true, educations: true, certificates: true
        }
      }),
      prisma.job.findUnique({ where: { id: jobId }, include: { jobSkills: { include: { skill: true } } } }),
      prisma.skill.findMany({ select: { name: true, standardizedName: true } })
    ]);
    if (!job || job.status !== 'ACTIVE') throw { statusCode: 404, message: 'Aktif iş ilanı bulunamadı.' };
    const stored = cv?.aiAnalyses[0]?.rawResponse;
    if (!cv || cv.analysisStatus !== 'COMPLETED' || !stored) throw { statusCode: 409, message: 'İş ilanı uyum analizi için önce en son CV analizini tamamlayın.' };

    const baseAnalysis = parseStoredAnalysis(stored);
    const jobRequirements = extractDescriptionRequirements(job.description, knownSkills, job.jobSkills.map(item => ({
      name: item.skill.name, standardizedName: item.skill.standardizedName, requiredLevel: item.requiredLevel, importance: item.importance
    })));
    const deterministic = calculateDeterministicMatch(
      baseAnalysis,
      jobRequirements,
      {
        cvSkills: cv.cvSkills.map(item => ({ name: item.skill.name, standardizedName: item.skill.standardizedName, evidenceText: item.evidenceText, source: item.source })),
        projects: cv.projects,
        experiences: cv.experiences,
        educations: cv.educations,
        certificates: cv.certificates
      },
      { description: job.description, experienceLevel: job.experienceLevel, title: job.title }
    );
    if (deterministic.score === null) {
      throw { statusCode: 422, message: 'İlan kriterleri ve CV kanıtlarıyla puanlama için yeterli veri yok.' };
    }
    const fallback = { ...deterministicNarrative(baseAnalysis, deterministic.matchedSkills, deterministic.unverifiedSkills), experienceAssessment: deterministic.experienceAssessment, educationAssessment: deterministic.educationAssessment };
    let aiStatus: 'available' | 'unavailable' = 'available';
    let narrative = fallback;
    try {
      const generated = await AiService.analyzeJobMatch(baseAnalysis, {
        title: job.title, description: job.description, experienceLevel: job.experienceLevel,
        skills: jobRequirements.map(item => ({ name: item.name, requiredLevel: item.requiredLevel, importance: item.importance }))
      });
      narrative = generated.data;
    } catch (error: any) {
      aiStatus = 'unavailable';
      // Keep only a safe, user-facing category; never persist provider payloads or CV contents.
      console.warn('[MATCH_AI_UNAVAILABLE]', { category: error?.message || 'AI açıklaması üretilemedi' });
    }
    const analysis: JobMatchAnalysis = {
      ...narrative,
      score: deterministic.score,
      matchedSkills: deterministic.matchedSkills,
      domainMismatch: deterministic.domainMismatch,
      unverifiedSkills: deterministic.unverifiedSkills,
      missingRequiredSkills: deterministic.missingRequiredSkills,
      missingPreferredSkills: deterministic.missingPreferredSkills,
      categoryScores: deterministic.categoryScores,
      experienceAssessment: deterministic.experienceAssessment,
      educationAssessment: deterministic.educationAssessment,
      strengths: deterministic.strengths,
      weaknesses: deterministic.weaknesses,
      recommendations: deterministic.recommendations,
      rationale: deterministic.rationale,
    };
    const aiSummary = JSON.stringify({ algorithmVersion: MATCH_ALGORITHM_VERSION, cvId: cv.id, analysis, aiStatus, scoreBreakdown: deterministic.scoreBreakdown });
    const saved = await prisma.matchResult.upsert({
      where: { userId_jobId: { userId, jobId } },
      create: { userId, jobId, score: analysis.score, matchedSkills: analysis.matchedSkills, missingSkills: analysis.unverifiedSkills, aiSummary },
      update: { score: analysis.score, matchedSkills: analysis.matchedSkills, missingSkills: analysis.unverifiedSkills, aiSummary },
      include: includeJob
    });
    return withAnalysis(saved);
  }
}
