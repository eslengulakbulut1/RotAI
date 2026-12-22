import { createCipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { cvAnalysisResultSchema } from './ai.service';

const KNOWN_TECH_SKILLS = [
  'TypeScript', 'JavaScript', 'Python', 'Java', 'C#', 'C++', 'Go', 'Rust', 'PHP', 'Kotlin', 'Swift',
  'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Express', 'NestJS', 'FastAPI', 'Django', 'Flask',
  'Spring Boot', '.NET', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'SQL', 'GraphQL', 'REST API',
  'Docker', 'Kubernetes', 'AWS', 'Azure', 'GCP', 'Linux', 'Git', 'CI/CD', 'Microservices', 'Kafka',
  'RabbitMQ', 'Tailwind CSS', 'HTML', 'CSS', 'TensorFlow', 'PyTorch', 'Machine Learning', 'Deep Learning',
  'NLP', 'LLM', 'Embedded', 'RTOS', 'FPGA', 'Agile', 'Scrum'
];
const adjacentSkills: Record<string, string[]> = {
  typescript: ['Node.js', 'PostgreSQL'], javascript: ['React', 'Node.js'], react: ['TypeScript', 'Vite'],
  python: ['FastAPI', 'PostgreSQL'], java: ['Spring Boot', 'PostgreSQL'], 'c#': ['.NET', 'SQL Server'],
  nodejs: ['TypeScript', 'Redis'], docker: ['Kubernetes', 'CI/CD'], postgresql: ['Redis', 'Database Indexing'],
  'c++': ['Linux', 'Concurrency'], linux: ['C++', 'Docker']
};

type JobCandidate = { externalId?: string | null; portal: string; title: string; company: string; location?: string | null; jobUrl: string; description: string; requiredSkills?: string[]; extractedSkills?: string[] };
type CandidateProfileInput = {
  skills: string[];
  projects?: Array<{ title?: string; description?: string; technologies?: string[] }>;
  experiences?: Array<{ position?: string; company?: string; description?: string }>;
  educations?: Array<{ school?: string; department?: string; degree?: string }>;
  location?: string | null;
  title?: string | null;
  summary?: string | null;
};
type ScoringPreferenceInput = { targetRoles?: string[]; preferredLocations?: string[] };

function encryptCredentials(value: string) {
  const keyMaterial = process.env.AGENT_ENCRYPTION_KEY;
  if (!keyMaterial) throw { statusCode: 503, message: 'Portal oturum bilgilerini kaydetmek için AGENT_ENCRYPTION_KEY yapılandırılmalıdır.' };
  const key = createHash('sha256').update(keyMaterial).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${encrypted.toString('base64')}`;
}

function safePreferences(preference: any) {
  const { portalCredentialsEncrypted, ...safe } = preference;
  return { ...safe, hasPortalCredentials: Boolean(portalCredentialsEncrypted) };
}

function normalize(value: string) {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/[ığüşöç]/g, ch => ({ ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c' }[ch] || ch))
    .trim();
}

function compactSkill(value: string) {
  return normalize(value).replace(/[.\s_-]+/g, '');
}

function makeCoverLetter(candidateName: string, job: JobCandidate, skills: string[]) {
  const evidenceSkills = skills.slice(0, 4).join(', ') || 'yazılım geliştirme deneyimim';
  return `Merhaba ${job.company} işe alım ekibi,\n\n${job.title} pozisyonuna başvurmak istiyorum. Özgeçmişimde yer alan ${evidenceSkills} deneyimimin rolünüzün ihtiyaçlarına katkı sağlayacağına inanıyorum. İlanın kapsamını ve ekibinizin hedeflerini görüşmekten memnuniyet duyarım.\n\nSaygılarımla,\n${candidateName || 'Aday'}`;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textContainsSkill(normalizedText: string, skill: string) {
  const target = normalize(skill);
  if (!target) return false;
  const pattern = new RegExp(`(?:^|[^a-z0-9_+#.])${escapeRegex(target)}(?:$|[^a-z0-9_+#.])`, 'i');
  if (pattern.test(normalizedText)) return true;
  if (target.includes('.') || target.includes(' ')) {
    const compactTarget = compactSkill(skill);
    if (compactTarget.length >= 4) {
      const compactPattern = new RegExp(`(?:^|[^a-z0-9_+#])${escapeRegex(compactTarget)}(?:$|[^a-z0-9_+#])`, 'i');
      return compactPattern.test(normalizedText);
    }
  }
  return false;
}

function extractRequiredSkills(job: JobCandidate, candidateSkills: string[]) {
  const seeded = [...(job.extractedSkills || []), ...(job.requiredSkills || [])].filter(Boolean);
  const haystack = normalize(`${job.title} ${job.description}`);
  const pool = [...KNOWN_TECH_SKILLS, ...candidateSkills];
  const fromText = pool.filter(skill => textContainsSkill(haystack, skill));
  const combined = [...seeded, ...fromText];
  return combined
    .filter((skill, index, items) => items.findIndex(item => compactSkill(item) === compactSkill(skill)) === index)
    .slice(0, 15);
}

function skillsMatch(a: string, b: string) {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return false;
  if (na === nb || compactSkill(na) === compactSkill(nb)) return true;
  if (na.length >= 4 && nb.length >= 4) {
    // Avoid false positive between Java and JavaScript
    if ((na === 'java' && nb.includes('javascript')) || (nb === 'java' && na.includes('javascript'))) return false;
    return na.includes(nb) || nb.includes(na);
  }
  return false;
}

const ROLE_SYNONYMS: Record<string, string[]> = {
  yazilim: ['software', 'developer', 'engineer'],
  software: ['yazilim', 'developer', 'engineer'],
  gelistirici: ['developer', 'engineer'],
  developer: ['gelistirici', 'engineer'],
  muhendisi: ['engineer', 'developer'],
  muhendis: ['engineer'],
  engineer: ['muhendisi', 'developer'],
  veri: ['data'],
  data: ['veri'],
  yapay: ['ai', 'ml'],
  zeka: ['ai', 'intelligence'],
  ai: ['yapay', 'ml', 'llm'],
  oyun: ['game', 'unity', 'unreal'],
  game: ['oyun', 'unity'],
  bulut: ['cloud', 'devops'],
  cloud: ['bulut', 'aws', 'azure'],
  guvenlik: ['security', 'cyber'],
  security: ['guvenlik'],
  ag: ['network', 'cisco'],
  network: ['ag', 'cisco'],
  fullstack: ['full', 'stack', 'frontend', 'backend'],
  frontend: ['react', 'vue', 'angular', 'ui'],
  backend: ['api', 'server', 'microservices']
};

const ROLE_DOMAINS: Record<string, string[]> = {
  hr: ['insan kaynaklari', 'human resources', 'hr', 'ik', 'personel', 'personnel', 'payroll', 'bordro', 'people culture', 'people operations', 'hrbp', 'hr business partner', 'recruiter', 'recruitment', 'talent acquisition', 'industrial relations'],
  ai: ['yapay zeka', 'artificial intelligence', 'machine learning', 'makine ogrenmesi', 'ml engineer', 'ai engineer', 'ai', 'llm'],
  data: ['veri', 'data analyst', 'data scientist', 'analytics', 'business intelligence', 'bi'],
  mechanical: ['makine muhendisligi', 'mechanical', 'mekanik', 'uretim', 'manufacturing'],
  electrical: ['elektrik muhendisligi', 'electrical', 'electronics', 'elektronik', 'embedded'],
  finance: ['finans', 'finance', 'muhasebe', 'accounting', 'bankacilik', 'banking'],
  sales: ['satis', 'sales', 'account executive', 'business development'],
  marketing: ['pazarlama', 'marketing', 'seo', 'icerik', 'content'],
  design: ['tasarim', 'design', 'ux', 'ui', 'product designer'],
  operations: ['operasyon', 'operations', 'lojistik', 'supply chain'],
  legal: ['hukuk', 'legal', 'avukat', 'lawyer', 'compliance'],
  healthcare: ['saglik', 'healthcare', 'hemsire', 'nurse', 'doktor', 'physician'],
  software: ['yazilim', 'software', 'developer', 'engineer', 'backend', 'frontend', 'full stack', 'fullstack', 'devops', 'qa', 'test automation']
};

function domainOf(value: string) {
  const normalized = ` ${normalize(value).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  for (const [domain, aliases] of Object.entries(ROLE_DOMAINS)) {
    if (aliases.some(alias => normalized.includes(` ${normalize(alias).replace(/[^a-z0-9]+/g, ' ').trim()} `))) return domain;
  }
  return null;
}

function roleAffinity(jobTitle: string, roles: string[]) {
  const jobNorm = normalize(jobTitle);
  if (!jobNorm) return 0;
  const jobDomain = domainOf(jobTitle);
  return roles.reduce((best, role) => {
    const roleNorm = normalize(role);
    if (!roleNorm) return best;
    const roleDomain = domainOf(role);
    if (roleDomain && jobDomain && roleDomain !== jobDomain) return best;
    if (jobNorm.includes(roleNorm) || roleNorm.includes(jobNorm)) return 1;
    if (roleDomain && jobDomain && roleDomain === jobDomain) return Math.max(best, 0.7);
    const roleTokens = new Set(tokenizeRole(role));
    const titleTokens = tokenizeRole(jobTitle);
    const overlap = titleTokens.filter(token => roleTokens.has(token)).length;
    return Math.max(best, overlap / Math.max(1, roleTokens.size));
  }, 0);
}

function jobMatchesRolePreferences(job: JobCandidate, roles: string[]) {
  return roles.length > 0 && roleAffinity(job.title, roles) >= 0.45;
}

function isRemoteLocation(value: string) {
  return /(?:^|\s)(remote|uzaktan|hibrit|hybrid)(?:$|\s)/.test(normalize(value));
}

function jobMatchesLocationPreferences(job: JobCandidate, locations: string[]) {
  if (!locations.length) return true;
  const remoteRequested = locations.some(isRemoteLocation);
  const jobLocation = normalize(job.location || '').replace(/[^a-z0-9]+/g, ' ').trim();
  if (isRemoteLocation(`${job.location || ''} ${job.description}`)) return remoteRequested;
  const specificLocations = locations.filter(location => !isRemoteLocation(location)).map(location => normalize(location).replace(/[^a-z0-9]+/g, ' ').trim()).filter(Boolean);
  if (!specificLocations.length) return remoteRequested && isRemoteLocation(job.description);
  return specificLocations.some(location => {
    if (['turkiye', 'turkey'].includes(location)) return /(?:^|\s)(turkiye|turkey)(?:$|\s)/.test(jobLocation);
    return ` ${jobLocation} `.includes(` ${location} `);
  });
}

function jobMatchesCurrentPreferences(job: JobCandidate, roles: string[], locations: string[]) {
  return jobMatchesRolePreferences(job, roles) && jobMatchesLocationPreferences(job, locations);
}

const ROLE_STOPWORDS = new Set(['and', 've', 'the', 'for', 'with', 'in', 'at', 'of', 'to', 'a', 'an', 'ile', 'uzerine', 'junior', 'mid', 'senior', 'kidemli', 'uzman', 'uzmani', 'lead', 'staff', 'hybrid', 'remote']);

function tokenizeRole(text: string): string[] {
  const tokens = normalize(text)
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .split(/\s+/)
    .filter(token => token.length >= 2 && !ROLE_STOPWORDS.has(token));
  const expanded = new Set<string>(tokens);
  for (const token of tokens) {
    for (const syn of ROLE_SYNONYMS[token] || []) expanded.add(syn);
  }
  return [...expanded];
}

function resolveScraperEndpoint(rawUrl?: string) {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.endsWith('/scrape-jobs') ? trimmed : `${trimmed}/scrape-jobs`;
}

function computeMultiDimensionalScore(job: JobCandidate, candidate: CandidateProfileInput, preferences: ScoringPreferenceInput = {}) {
  const cvSkills = candidate.skills || [];
  const required = extractRequiredSkills(job, cvSkills);

  // Teknik gereksinimler ve CV'de kanıtlanan beceriler: %40
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const reqSkill of required) {
    if (cvSkills.some(cvSkill => skillsMatch(cvSkill, reqSkill))) {
      matchedSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }
  const jobHaystack = normalize(`${job.title} ${job.description}`);
  let techScore = 0;
  if (required.length > 0) {
    techScore = (matchedSkills.length / required.length) * 40;
  } else {
    const cvHits = cvSkills.filter(skill => textContainsSkill(jobHaystack, skill));
    cvHits.forEach(hit => matchedSkills.push(hit));
    techScore = cvHits.length > 0 ? Math.min(32, cvHits.length * 8) : 0;
  }

  // Tercih edilen meslek / CV rolü uyumu: %30
  const jobRoleTokens = tokenizeRole(`${job.title} ${job.description.slice(0, 350)}`);
  const candidateRoles = [...(preferences.targetRoles || []), candidate.title || '', ...(candidate.experiences || []).slice(0, 2).map(exp => exp.position || '')].filter(Boolean);
  const roleRatio = roleAffinity(job.title, candidateRoles);
  const roleScore = Math.round(roleRatio * 30 * 10) / 10;

  // Proje ve deneyimde ilan becerilerinin kanıtı: %20
  const evidenceTexts = [
    ...(candidate.projects || []).map(p => normalize(`${p.title || ''} ${p.description || ''} ${(p.technologies || []).join(' ')}`)),
    ...(candidate.experiences || []).map(e => normalize(`${e.position || ''} ${e.description || ''}`))
  ].filter(Boolean);
  let evidenceScore = 0;
  if (evidenceTexts.length > 0) {
    if (required.length > 0) {
      const evidenced = required.filter(reqSkill =>
        evidenceTexts.some(text => textContainsSkill(text, reqSkill))
      );
      evidenceScore = (evidenced.length / required.length) * 20;
    } else {
      const domainHits = jobRoleTokens.filter(tok => evidenceTexts.some(text => text.includes(tok)));
      evidenceScore = Math.min(20, domainHits.length * 4);
    }
  }

  const candidateDomain = [candidate.title || '', ...(candidate.experiences || []).slice(0, 2).map(exp => exp.position || ''), ...(candidate.educations || []).slice(0, 1).map(education => education.department || '')].map(domainOf).find(Boolean) || null;
  const jobDomain = domainOf(job.title);
  // Eğitim kanıtı: %5
  const educationText = (candidate.educations || []).map(education => normalize(`${education.school || ''} ${education.department || ''} ${education.degree || ''}`)).join(' ');
  const educationHits = required.filter(skill => textContainsSkill(educationText, skill)).length;
  const educationDomain = domainOf(educationText);
  const educationScore = educationDomain && jobDomain && educationDomain === jobDomain
    ? 5
    : required.length ? Math.min(5, (educationHits / required.length) * 5) : 0;

  // Tercih edilen konumla doğrulanmış ilan konumu: %5
  const prefLocs = (preferences.preferredLocations || []).map(normalize).filter(Boolean);
  const candLoc = normalize(candidate.location || '');
  const jobLocText = normalize(job.location || '');
  const locationScore = !prefLocs.length ? 2.5 : jobMatchesLocationPreferences(job, preferences.preferredLocations || []) ? 5 : (candLoc && jobLocText.includes(candLoc) ? 5 : 0);

  const domainMismatch = Boolean(candidateDomain && jobDomain && candidateDomain !== jobDomain);

  let matchScore = Math.max(0, Math.min(100, Math.round(techScore + roleScore + evidenceScore + educationScore + locationScore)));
  if (domainMismatch) matchScore = Math.min(matchScore, 34);

  const rolePct = Math.round((roleScore / 30) * 100);
  const evidencePct = Math.round((evidenceScore / 20) * 100);
  const locationPct = Math.round((locationScore / 5) * 100);

  let matchReason: string;
  if (domainMismatch) {
    matchReason = `Alan uyuşmazlığı: CV'niz ${candidateDomain} alanında, ilan ${jobDomain} alanında. Bu fark nedeniyle uyum skoru sınırlandırıldı. Eşleşen beceriler ${matchedSkills.length}/${required.length}; konum uyumu %${locationPct}.`;
  } else if (required.length > 0) {
    const matchedSummary = matchedSkills.length
      ? `${matchedSkills.slice(0, 5).join(', ')}${matchedSkills.length > 5 ? ` ve +${matchedSkills.length - 5} beceri` : ''}`
      : 'hiçbiri';
    const missingSummary = missingSkills.length
      ? `; ${missingSkills.slice(0, 4).join(', ')}${missingSkills.length > 4 ? ` (+${missingSkills.length - 4})` : ''} gelişim alanı olarak belirlendi`
      : '';
    matchReason = matchedSkills.length > 0
      ? `İlanda istenen ${required.length} teknik yetkinlikten ${matchedSkills.length}'i (${matchedSummary}) CV'nizde ve projelerinizde doğrulandı${missingSummary}. Rol uyumu %${rolePct}, proje/deneyim kanıtı %${evidencePct}, konum uyumu %${locationPct}.`
      : `İlanda belirlenen ${required.length} teknik yetkinlik (${required.slice(0, 4).join(', ')}) CV'nizde doğrudan bulunamadı. Rol uyumu %${rolePct}, konum uyumu %${locationPct}.`;
  } else {
    matchReason = `İlan açıklamasında açık teknoloji listesi sınırlı olduğundan rol uyumu (%${rolePct}), proje/deneyim örtüşmesi (%${evidencePct}) ve konum uyumu (%${locationPct}) üzerinden değerlendirildi.`;
  }

  return {
    matchScore,
    matchedSkills,
    missingSkills,
    matchReason,
    breakdown: {
      technicalSkills: Math.round(techScore),
      roleAlignment: Math.round(roleScore),
      projectEvidence: Math.round(evidenceScore),
      educationFit: Math.round(educationScore),
      locationFit: Math.round(locationScore)
    }
  };
}

function fallbackJobs(portals: string[], roles: string[], locations: string[], skills: string[]): JobCandidate[] {
  const roleList = roles.map(role => role.trim()).filter(Boolean);
  if (!roleList.length) return [];
  const portalCompanies: Record<string, string[]> = {
    'Savunma Kariyer': ['Anadolu Teknoloji Sistemleri', 'Savunma Yazılım A.Ş.'],
    LinkedIn: ['Northstar Software', 'Cloudline Technologies'],
    'Kariyer.net': ['MaviBulut Teknoloji', 'Pusula Dijital']
  };
  const allSkills = [...new Set(skills)];
  const extraSkills = allSkills.flatMap(skill => adjacentSkills[normalize(skill).replace(/[.\s]/g, '')] || adjacentSkills[normalize(skill)] || []);
  const requiredSkills = [...allSkills.slice(0, 3), ...extraSkills].filter((skill, index, items) => items.findIndex(item => normalize(item) === normalize(skill)) === index).slice(0, 5);
  const generated: JobCandidate[] = [];
  portals.forEach((portal, portalIndex) => {
    const companies = portalCompanies[portal] || [`${portal} Teknoloji İş Ortağı`];
    roleList.slice(0, 2).forEach((role, roleIndex) => {
      const slug = `${portal}-${role}`.toLocaleLowerCase('tr-TR').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const location = locations[roleIndex % Math.max(1, locations.length)] || '';
      generated.push({
        externalId: `demo-${slug}`, portal, title: role, company: companies[roleIndex % companies.length], location,
        jobUrl: `https://jobs.smartcareer.example/${slug}`, requiredSkills,
        description: `${role} ekibimize katılacak, ${allSkills.slice(0, 3).join(', ') || 'modern yazılım teknolojileri'} ile ürün ve servisler geliştirecek bir ekip arkadaşı arıyoruz. Adaydan test edilebilir kod, teknik kararlarını açıklayabilme ve ekip çalışmasına katkı beklenmektedir. ${requiredSkills.join(', ')} deneyimi tercih sebebidir.`
      });
    });
  });
  return generated;
}

function parseScraperJobs(payload: any, portals: string[]): JobCandidate[] {
  const list = Array.isArray(payload) ? payload : payload?.jobs;
  if (!Array.isArray(list)) return [];
  const normalizedPortals = portals.map(normalize);
  return list.flatMap((item: any) => {
    if (!item || typeof item !== 'object') return [];
    const portal = String(item.portal || item.source || '').trim();
    const jobUrl = String(item.jobUrl || item.url || '').trim();
    try { new URL(jobUrl); } catch { return []; }
    const portalAllowed = !normalizedPortals.length || normalizedPortals.includes(normalize(portal));
    if (!portalAllowed || !item.title || !item.company || !item.description) return [];
    const requiredSkills = Array.isArray(item.requiredSkills) ? item.requiredSkills.filter((s: any) => typeof s === 'string').slice(0, 30) : [];
    const extractedSkills = Array.isArray(item.extractedSkills) ? item.extractedSkills.filter((s: any) => typeof s === 'string').slice(0, 30) : [];
    return [{ externalId: item.externalId ? String(item.externalId).slice(0, 200) : null, portal, title: String(item.title).slice(0, 200), company: String(item.company).slice(0, 200), location: item.location ? String(item.location).slice(0, 200) : null, jobUrl, description: String(item.description).slice(0, 20_000), requiredSkills, extractedSkills }];
  });
}

async function getCandidateData(userId: string) {
  const cv = await prisma.cV.findFirst({ where: { userId, analysisStatus: 'COMPLETED', aiAnalyses: { some: { status: 'COMPLETED' } } }, orderBy: { uploadedAt: 'desc' }, include: {
    aiAnalyses: { where: { status: 'COMPLETED' }, take: 1, orderBy: { createdAt: 'desc' } },
    cvSkills: { include: { skill: true } }, projects: true, experiences: true, educations: true, user: { include: { profile: true } }
  } });
  if (!cv?.aiAnalyses[0]) throw { statusCode: 409, message: 'İlan taraması için tamamlanmış CV analizi gereklidir.' };
  const parsed = cvAnalysisResultSchema.safeParse(cv.aiAnalyses[0].rawResponse);
  if (!parsed.success) throw { statusCode: 409, message: 'CV analiz veriniz okunamadı. CV analizinizi yenileyip tekrar deneyin.' };
  const projectTechs = parsed.data.projects.flatMap(project => project.technologies || []);
  const skills = [...new Set([...parsed.data.skills.map(item => item.name), ...cv.cvSkills.map(item => item.skill.name), ...projectTechs].filter(Boolean))];
  if (!skills.length) throw { statusCode: 409, message: 'CV’nizde eşleştirme için kullanılabilir beceri bulunamadı.' };
  return {
    cv,
    parsed: parsed.data,
    skills,
    projects: parsed.data.projects,
    experiences: parsed.data.experiences,
    educations: parsed.data.educations,
    location: cv.user.profile?.location || parsed.data.personalInfo?.location || '',
    title: cv.user.profile?.title?.trim() || parsed.data.experiences.find(experience => experience.position.trim())?.position.trim() || '',
    summary: parsed.data.summary,
    name: `${cv.user.profile?.firstName || ''} ${cv.user.profile?.lastName || ''}`.trim()
  };
}

export class JobAgentService {
  static async postAutoApplyWebhook(payload: Record<string, unknown>) {
    const url = env.N8N_AUTO_APPLY_WEBHOOK_URL;
    if (!url) return;
    const secret = env.N8N_WEBHOOK_SECRET;
    if (!secret) {
      console.warn('[N8N_AUTO_APPLY_WEBHOOK_SKIPPED] N8N_WEBHOOK_SECRET yapılandırılmamış.');
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret }, body: JSON.stringify(payload), signal: controller.signal });
      if (!response.ok) console.warn('[N8N_AUTO_APPLY_WEBHOOK_FAILED]', response.status);
    } catch (error: any) { console.warn('[N8N_AUTO_APPLY_WEBHOOK_FAILED]', error?.name === 'AbortError' ? 'timeout' : error?.message || 'unavailable'); }
    finally { clearTimeout(timeout); }
  }
  static scoreJob(job: JobCandidate, candidate: CandidateProfileInput, preferences: ScoringPreferenceInput = {}) {
    return computeMultiDimensionalScore(job, candidate, preferences);
  }

  static async getOrCreatePreferences(userId: string) {
    const preference = await prisma.agentPreference.upsert({ where: { userId }, update: {}, create: { userId } });
    return safePreferences(preference);
  }

  static async updatePreferences(userId: string, data: any) {
    const existing = await prisma.agentPreference.upsert({ where: { userId }, update: {}, create: { userId } });
    const update: any = {};
    for (const key of ['targetRoles', 'preferredLocations', 'targetPortals', 'minMatchScore', 'autoApplyEnabled', 'isActive']) {
      if (Object.prototype.hasOwnProperty.call(data, key)) update[key] = data[key];
    }
    if (typeof data.portalCredentials === 'string' && data.portalCredentials.trim()) update.portalCredentialsEncrypted = encryptCredentials(data.portalCredentials.trim());
    if (data.clearPortalCredentials === true) update.portalCredentialsEncrypted = null;
    const preference = await prisma.agentPreference.update({ where: { id: existing.id }, data: update });
    return safePreferences(preference);
  }

  static verifyN8nSecret(providedSecret?: string) {
    const expectedSecret = (process.env.N8N_WEBHOOK_SECRET || '').trim();
    if (!expectedSecret) throw { statusCode: 503, message: 'N8N_WEBHOOK_SECRET yapılandırılmamış.', expose: true };
    const candidate = (providedSecret || '').trim();
    const expectedBuf = Buffer.from(expectedSecret, 'utf8');
    const candidateBuf = Buffer.from(candidate, 'utf8');
    if (expectedBuf.length !== candidateBuf.length || !timingSafeEqual(expectedBuf, candidateBuf)) {
      throw { statusCode: 401, message: 'Geçersiz n8n webhook gizli anahtarı.' };
    }
  }

  static async scanJobsForUser(userId: string) {
    const [preferences, candidate] = await Promise.all([this.getOrCreatePreferences(userId), getCandidateData(userId)]);
    if (!preferences.isActive) throw { statusCode: 409, message: 'Kariyer ajanı pasif durumda. Önce ayarlardan etkinleştirin.' };
    const searchRoles = preferences.targetRoles.map((role: string) => role.trim()).filter(Boolean);
    if (!searchRoles.length) throw { statusCode: 409, message: 'İlan taraması için Ajan tercihleri bölümünden en az bir hedef pozisyon ekleyin. CV unvanınızı öneri olarak ekleyebilirsiniz.', expose: true };
    const scanLocations = preferences.preferredLocations.map((location: string) => location.trim()).filter(Boolean);
    const scoringPreferences = { ...preferences, targetRoles: searchRoles, preferredLocations: scanLocations };
    let jobs: JobCandidate[] = [];
    const scraperUrl = resolveScraperEndpoint(process.env.SCRAPER_SERVICE_URL);
    if (scraperUrl) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45_000);
      try {
        const response = await fetch(scraperUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            targetRoles: searchRoles,
            preferredLocations: scanLocations,
            targetPortals: preferences.targetPortals,
            skills: candidate.skills,
            limit: 12
          })
        });
        if (!response.ok) throw new Error(`scraper HTTP ${response.status}`);
        jobs = parseScraperJobs(await response.json(), preferences.targetPortals);
      } catch (error: any) {
        console.warn('[JOB_AGENT_SCRAPER_UNAVAILABLE]', error?.name === 'AbortError' ? 'timeout' : error?.message || 'unavailable');
        throw { statusCode: 503, message: 'İlan tarama servisine şu anda ulaşılamıyor. Lütfen scraper servisinin çalıştığından emin olun.', expose: true };
      } finally { clearTimeout(timeout); }
    } else {
      jobs = fallbackJobs(preferences.targetPortals, searchRoles, scanLocations, candidate.skills);
    }
    const eligibleJobs = jobs.filter(job => jobMatchesCurrentPreferences(job, searchRoles, scanLocations));
    const uniqueJobs = eligibleJobs.filter((job, index) => eligibleJobs.findIndex(other => other.jobUrl === job.jobUrl || (job.externalId && other.portal === job.portal && other.externalId === job.externalId)) === index);
    const previousUnapplied = await prisma.discoveredJob.findMany({ where: { userId, status: { in: ['DISCOVERED', 'READY_TO_APPLY'] } }, select: { id: true, title: true, location: true, description: true, portal: true, jobUrl: true, company: true } });
    const staleIds = previousUnapplied.filter(job => !jobMatchesCurrentPreferences(job, searchRoles, scanLocations)).map(job => job.id);
    if (staleIds.length) await prisma.discoveredJob.deleteMany({ where: { userId, id: { in: staleIds }, status: { in: ['DISCOVERED', 'READY_TO_APPLY'] } } });
    const saved: any[] = [];
    let newJobsCount = 0;
    for (const job of uniqueJobs) {
      const match = JobAgentService.scoreJob(job, candidate, scoringPreferences);
      const shouldPrepare = preferences.autoApplyEnabled && match.matchScore >= preferences.minMatchScore;
      const cover = shouldPrepare ? makeCoverLetter(candidate.name, job, candidate.skills) : undefined;
      const existing = await prisma.discoveredJob.findFirst({ where: { userId, OR: [{ jobUrl: job.jobUrl }, ...(job.externalId ? [{ portal: job.portal, externalId: job.externalId }] : [])] } });
      const status = existing && ['APPLIED', 'SKIPPED'].includes(existing.status) ? existing.status : shouldPrepare ? 'READY_TO_APPLY' : 'DISCOVERED';
      const data: any = { portal: job.portal, title: job.title, company: job.company, location: job.location, jobUrl: job.jobUrl, description: job.description, externalId: job.externalId || null, matchScore: match.matchScore, matchReason: match.matchReason, matchedSkills: match.matchedSkills, missingSkills: match.missingSkills, status };
      if (cover) data.generatedCoverLetter = cover;
      if (!existing) newJobsCount += 1;
      let savedJob = existing ? await prisma.discoveredJob.update({ where: { id: existing.id }, data }) : await prisma.discoveredJob.create({ data: { userId, ...data } });
      if (shouldPrepare && savedJob.status === 'READY_TO_APPLY' && !savedJob.notifiedAt) {
        const notifiedAt = new Date();
        savedJob = await prisma.$transaction(async tx => {
          const marked = await tx.discoveredJob.updateMany({ where: { id: savedJob.id, status: 'READY_TO_APPLY', notifiedAt: null }, data: { notifiedAt } });
          if (!marked.count) return tx.discoveredJob.findUniqueOrThrow({ where: { id: savedJob.id } });
          await tx.notification.create({
            data: {
              userId,
              type: 'APPLICATION_STATUS',
              title: 'Onay bekleyen otomatik başvuru',
              message: `${savedJob.company} - ${savedJob.title} ilanı için %${savedJob.matchScore} uyum bulundu. Başvuru kaydı oluşturulup n8n akışı tetiklensin mi?`,
              link: '/seeker/agent?tab=pending'
            }
          });
          return tx.discoveredJob.findUniqueOrThrow({ where: { id: savedJob.id } });
        });
      }
      saved.push(savedJob);
    }
    await prisma.agentPreference.update({ where: { userId }, data: { lastScannedAt: new Date() } });
    return { scannedCount: uniqueJobs.length, newJobsCount, jobs: saved };
  }

  static async runCronScan() {
    const activePreferences = await prisma.agentPreference.findMany({
      where: { isActive: true },
      select: { userId: true, minMatchScore: true, user: { select: { email: true } } }
    });
    let scannedUsers = 0;
    let totalNewJobs = 0;
    const highMatchJobs: Array<{ id: string; userId: string; email: string | null; portal: string; title: string; jobTitle: string; company: string; location: string | null; jobUrl: string; matchScore: number; matchReason: string | null; status: string }> = [];

    for (const preference of activePreferences) {
      try {
        const result = await this.scanJobsForUser(preference.userId);
        scannedUsers += 1;
        totalNewJobs += result.newJobsCount;
      } catch (error: any) {
        console.warn('[JOB_AGENT_CRON_SCAN_SKIPPED]', preference.userId, error?.message || 'error');
      }

      try {
        // Deliver eligible jobs until n8n confirms them through /n8n-notify.
        // This also recovers jobs that were already in the database before a
        // workflow run failed or before the notification webhook was added.
        const pendingJobs = await prisma.discoveredJob.findMany({
          where: {
            userId: preference.userId,
            matchScore: { gte: preference.minMatchScore },
            notifiedAt: null,
            status: { notIn: ['APPLIED', 'SKIPPED', 'FAILED'] }
          },
          orderBy: [{ matchScore: 'desc' }, { createdAt: 'desc' }],
          take: 3
        });
        for (const job of pendingJobs) {
          highMatchJobs.push({
            id: job.id,
            userId: job.userId,
            email: preference.user?.email ?? null,
            portal: job.portal,
            title: job.title,
            jobTitle: job.title,
            company: job.company,
            location: job.location ?? null,
            jobUrl: job.jobUrl,
            matchScore: job.matchScore,
            matchReason: job.matchReason ?? null,
            status: job.status
          });
        }
      } catch (error: any) {
        console.warn('[JOB_AGENT_PENDING_NOTIFICATIONS_FAILED]', preference.userId, error?.message || 'error');
      }
    }

    return {
      scannedUsers,
      totalNewJobs,
      highMatchCount: highMatchJobs.length,
      highMatchJobs
    };
  }

  static async createN8nNotification(input: {
    userId?: string;
    email?: string;
    jobTitle: string;
    company: string;
    portal?: string;
    matchScore: number;
    jobUrl?: string;
    matchReason?: string;
  }) {
    let user = input.userId
      ? await prisma.user.findUnique({ where: { id: input.userId }, select: { id: true, email: true } })
      : null;
    if (!user && input.email) {
      user = await prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() }, select: { id: true, email: true } });
    }
    if (!user) throw { statusCode: 404, message: 'Bildirim gönderilecek kullanıcı bulunamadı.' };

    const score = Math.max(0, Math.min(100, Math.round(input.matchScore)));
    const title = `Yeni Yüksek Uyumlu İlan: %${score} - ${input.jobTitle} (${input.company})`;
    const fallbackMessage = `${input.portal ? `${input.portal} üzerinde ` : ''}${input.company} - ${input.jobTitle} ilanı CV'nizle %${score} uyumlu bulundu.${input.jobUrl ? ` (${input.jobUrl})` : ''}`;
    const message = input.matchReason?.trim() || fallbackMessage;

    const notification = await prisma.$transaction(async tx => {
      const created = await tx.notification.create({
        data: {
          userId: user.id,
          type: 'APPLICATION_STATUS',
          title,
          message,
          link: '/seeker/agent',
          isRead: false
        },
        select: { id: true }
      });
      if (input.jobUrl) {
        await tx.discoveredJob.updateMany({
          where: { userId: user.id, jobUrl: input.jobUrl, notifiedAt: null },
          data: { notifiedAt: new Date() }
        });
      }
      return created;
    });

    return { success: true, notificationId: notification.id };
  }

  static async getJobs(userId: string, filters: { status?: string; minScore?: number }) {
    const preferences = await this.getOrCreatePreferences(userId);
    const roles = preferences.targetRoles.map((role: string) => role.trim()).filter(Boolean);
    if (!roles.length) return [];
    const jobs = await prisma.discoveredJob.findMany({ where: { userId, ...(filters.status ? { status: filters.status as any } : {}), ...(filters.minScore != null ? { matchScore: { gte: filters.minScore } } : {}) }, orderBy: [{ matchScore: 'desc' }, { createdAt: 'desc' }] });
    return jobs.filter(job => jobMatchesCurrentPreferences(job, roles, preferences.preferredLocations));
  }

  static async applyToJob(userId: string, id: string, editedCoverLetter?: string) {
    const job = await prisma.discoveredJob.findFirst({ where: { id, userId } });
    if (!job) throw { statusCode: 404, message: 'Bulunan ilan bulunamadı.' };
    if (job.status === 'APPLIED') return { ...job, simulated: true };
    if (job.status === 'SKIPPED') throw { statusCode: 409, message: 'Pas geçilen ilana başvuru yapılamaz.' };
    const candidate = await getCandidateData(userId);
    const cover = editedCoverLetter?.trim() || job.generatedCoverLetter || makeCoverLetter(candidate.name, job, candidate.skills);
    const updated = await prisma.$transaction(async tx => {
      const applied = await tx.discoveredJob.update({ where: { id }, data: { generatedCoverLetter: cover, status: 'APPLIED', appliedAt: new Date() } });
      await tx.notification.create({ data: { userId, type: 'APPLICATION_STATUS', title: 'Takip kaydı oluşturuldu', message: `${job.title} ilanı için Kariyerium/RotAI üzerinde takip kaydı oluşturuldu. n8n otomatik başvuru akışı tetiklenmedi; dış portalda doğrudan form gönderimi yapılmadı.`, link: '/seeker/agent' } });
      return applied;
    });
    return { ...updated, simulated: true, message: 'Kariyerium/RotAI üzerinde takip kaydı oluşturuldu; dış portalda doğrudan form gönderimi yapılmadı.' };
  }

  static async approveAndApplyToJob(userId: string, id: string, editedCoverLetter?: string) {
    const job = await prisma.discoveredJob.findFirst({ where: { id, userId } });
    if (!job) throw { statusCode: 404, message: 'Bulunan ilan bulunamadı.' };
    if (job.status === 'APPLIED') return { ...job, alreadyApplied: true };
    if (job.status === 'SKIPPED') throw { statusCode: 409, message: 'Pas geçilen ilana başvuru yapılamaz.' };

    const candidate = await getCandidateData(userId);
    const cover = editedCoverLetter?.trim() || job.generatedCoverLetter || makeCoverLetter(candidate.name, job, candidate.skills);
    const appliedAt = new Date();

    const updated = await prisma.$transaction(async tx => {
      const applied = await tx.discoveredJob.updateMany({
        where: { id, userId, status: { notIn: ['APPLIED', 'SKIPPED'] } },
        data: { status: 'APPLIED', autoApplied: true, appliedAt, generatedCoverLetter: cover }
      });
      if (!applied.count) return tx.discoveredJob.findUniqueOrThrow({ where: { id } });
      await tx.notification.create({
        data: {
          userId,
          type: 'APPLICATION_STATUS',
          title: 'Takip kaydı oluşturuldu',
          message: `${job.company} - ${job.title} ilanı için başvuru takip kaydı oluşturuldu ve n8n akışı tetiklendi.`,
          link: '/seeker/agent?tab=auto_applied'
        }
      });
      return tx.discoveredJob.findUniqueOrThrow({ where: { id } });
    });

    if (updated.status === 'APPLIED') {
      void this.postAutoApplyWebhook({
        event: 'auto_apply',
        jobId: updated.id,
        jobTitle: updated.title,
        company: updated.company,
        candidateId: userId,
        candidateEmail: candidate.cv.user.email,
        matchScore: updated.matchScore,
        applicationId: updated.id,
        timestamp: appliedAt.toISOString()
      }).catch(error => console.warn('[N8N_AUTO_APPLY_WEBHOOK_FAILED]', error?.message || 'unavailable'));
    }

    return updated;
  }

  static async skipJob(userId: string, id: string) {
    const result = await prisma.discoveredJob.updateMany({ where: { id, userId, status: { not: 'APPLIED' } }, data: { status: 'SKIPPED' } });
    if (!result.count) throw { statusCode: 404, message: 'Pas geçilebilecek ilan bulunamadı.' };
    return prisma.discoveredJob.findFirst({ where: { id, userId } });
  }

  static async getInterviewSource(userId: string, jobId: string) {
    const [job, candidate] = await Promise.all([
      prisma.discoveredJob.findFirst({ where: { id: jobId, userId } }), getCandidateData(userId)
    ]);
    if (!job) throw { statusCode: 404, message: 'Bulunan ilan bulunamadı.' };
    return { job, candidate };
  }
}
