import { randomBytes } from 'node:crypto';
import { InterviewSessionStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { cvAnalysisResultSchema } from './ai.service';
import { createAiProvider } from './ai-provider';
import { MatchService } from './match.service';
import { generateTechnicalQuestions } from './technical-interview.generator';
import { JobAgentService } from './job-agent.service';
import { NGROK_SKIP_BROWSER_WARNING_HEADER } from '../utils/ngrok.utils';

const generatedQuestionSchema = z.object({
  category: z.enum(['CV_EVIDENCE', 'SKILL_GAP', 'ROLE_SCENARIO']),
  competency: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(20).max(1200)
});

export const interviewQuestionsSchema = z.object({ questions: z.array(generatedQuestionSchema).min(3).max(10) });

const geminiInterviewQuestionSchema = z.object({
  question: z.string().trim().min(20).max(1200),
  category: z.enum(['Teknik', 'Senaryo', 'Deneyim/Proje', 'Eksik Beceri']),
  difficulty: z.enum(['Kolay', 'Orta', 'Zor']),
  expectedFocus: z.string().trim().min(10).max(500)
}).strict();
const geminiInterviewOutputSchema = z.object({ questions: z.array(geminiInterviewQuestionSchema).length(5) }).strict();

async function generateInterviewQuestions(cv: unknown, job: { title: string; description: string; requirements: Array<{ name: string; requiredLevel?: string; importance?: string }> }, matchedSkills: string[], missingSkills: string[]) {
  try {
    const provider = createAiProvider();
    const result = await provider.generateStructured({
      schema: geminiInterviewOutputSchema,
      task: 'interview_preparation',
      maxOutputTokens: 4096,
      instruction: `Bir teknik işe alım uzmanı gibi Türkçe, ilana özel tam 5 ön hazırlık mülakat sorusu üret. Aşağıdaki JSON şemasına uy: {"questions":[{"question":"...","category":"Teknik|Senaryo|Deneyim/Proje|Eksik Beceri","difficulty":"Kolay|Orta|Zor","expectedFocus":"..."}]}. Soruların çoğu Teknik veya Senaryo kategorisinde, gerçekçi ve problem çözme/teknik karar ölçen sorular olsun; ezber tanımı sorma. İlan başlığını, açıklamasını ve zorunlu/tercih edilen becerileri adayın CV kanıtlarıyla birlikte kullan; ilanda adı geçen teknolojiye doğrudan odaklan. CV'de kanıtlanan proje/deneyimden en fazla bir soru sor. Eksik beceriler varsa bunlardan en az 1, mümkünse 2 soruyu Eksik Beceri kategorisinde kur; adayın yaklaşım, öğrenme ve uyarlama becerisini sorgula, deneyim uydurma. Her expectedFocus kısa değerlendirme ölçütü olsun. Yalnızca JSON döndür.`,
      input: JSON.stringify({ cvEvidence: cv, job, matchedSkills, missingSkills })
    });
    const questions = result.data.questions;
    if (missingSkills.length && questions.filter(question => question.category === 'Eksik Beceri').length < Math.min(2, missingSkills.length)) {
      throw new Error('Gemini yanıtında ilan beceri açığı soruları yetersiz.');
    }
    return {
      questions: questions.map((question, index) => ({
        id: `gemini-interview-${index + 1}`,
        category: question.category,
        topic: question.category,
        difficulty: question.difficulty,
        question: question.question,
        expected_key_points: [question.expectedFocus]
      })),
      provider: result.provider || 'Google Gemini', model: result.model || provider.model || 'configured-gemini-model'
    };
  } catch (error: any) {
    console.warn('[INTERVIEW_GEMINI_UNAVAILABLE]', error?.message || 'Gemini interview generation failed; using existing fallback.');
    const fallback = await generateTechnicalQuestions(cv as any, job.title, job.description, {
      requiredSkills: job.requirements.map(skill => skill.name), matchedSkills, missingSkills
    });
    return fallback;
  }
}

type InterviewQuestionOutput = z.infer<typeof interviewQuestionsSchema>['questions'][number];
const cleanPromptValue = (value: unknown, maxLength = 100) => (typeof value === 'string' ? value : String(value ?? '')).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength) || 'bu yetkinlik';

function validateGeneratedQuestions(value: unknown, expectedCount: number) {
  const parsed = interviewQuestionsSchema.safeParse(value);
  if (!parsed.success || parsed.data.questions.length !== expectedCount ||
      new Set(parsed.data.questions.map(question => question.prompt.toLocaleLowerCase('tr-TR'))).size !== expectedCount) {
    throw new Error('Üretilen mülakat soruları beklenen biçimde değil.');
  }
  return parsed.data.questions;
}

async function generateWithCustomVlm(baseUrl: string, input: Record<string, unknown>, expectedCount: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/generate-interview`, {
      method: 'POST', headers: { ...NGROK_SKIP_BROWSER_WARNING_HEADER, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input), signal: controller.signal
    });
    if (!response.ok) throw new Error(`Custom VLM HTTP ${response.status}`);
    const payload: any = await response.json();
    const questions = validateGeneratedQuestions(payload?.data ?? payload, expectedCount);
    return { questions, provider: 'Custom VLM', model: 'generate-interview' };
  } finally {
    clearTimeout(timeout);
  }
}

function seededShuffle<T>(items: T[], seed: string) {
  let state = [...seed].reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 7) || 1;
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    const swapIndex = state % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function generateTemplateQuestions(input: {
  questionCount: number; seed: string; cv: { summary: string; skills: Array<{ name: string; level?: string; evidenceText: string }>; experiences: Array<{ position: string; company: string; description: string }>; projects: Array<{ title: string; description?: string; technologies: string[] }> };
  job: { title: string; description: string; requirements: Array<{ name: string }> }; missingSkills: Array<{ name: string; requirement?: string }>
}) {
  const cvEvidence: InterviewQuestionOutput[] = [];
  for (const project of input.cv.projects) {
    const title = cleanPromptValue(project.title);
    const focus = cleanPromptValue(project.technologies.slice(0, 3).join(', ') || project.description || project.title, 160);
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: title, prompt: `CV'nizde yer alan “${title}” projesinde ${focus} ile ilgili katkınızı, karşılaştığınız teknik bir sorunu ve sonucu anlatır mısınız?` });
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: title, prompt: `“${title}” projesinde kullandığınız teknik yaklaşımı nasıl seçtiğinizi, değerlendirdiğiniz alternatifi ve sonucu açıklar mısınız?` });
  }
  for (const experience of input.cv.experiences) {
    const position = cleanPromptValue(experience.position);
    const company = cleanPromptValue(experience.company);
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: position, prompt: `CV'nizde belirttiğiniz ${position}${experience.company ? ` (${company})` : ''} deneyiminde çözdüğünüz önemli bir problemi ve yaklaşımınızı örnekle açıklar mısınız?` });
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: position, prompt: `${position} deneyiminizde aldığınız bir teknik kararın ekip veya ürün üzerindeki etkisini nasıl ölçtünüz?` });
  }
  for (const skill of input.cv.skills) {
    const name = cleanPromptValue(skill.name);
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: name, prompt: `CV'nizde yer alan ${name} yetkinliğini kullandığınız somut bir örneği, katkınızı ve elde ettiğiniz sonucu paylaşır mısınız?` });
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: name, prompt: `${name} ile çalışırken karşılaştığınız zorlayıcı bir durumu ve çözümünüzü adım adım anlatır mısınız?` });
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: name, prompt: `${name} yetkinliğinizi bu ilandaki bir göreve nasıl uygular, doğru çalıştığını nasıl doğrularsınız?` });
  }
  if (!cvEvidence.length && input.cv.summary.trim()) {
    cvEvidence.push({ category: 'CV_EVIDENCE', competency: 'CV özeti', prompt: `CV özetinizdeki deneyimlerden bu ${input.job.title} rolüne en çok katkı sağlayacağını düşündüğünüz örneği ve kendi katkınızı anlatır mısınız?` });
  }

  const gaps: InterviewQuestionOutput[] = input.missingSkills.flatMap(skill => {
    const name = cleanPromptValue(skill.name);
    const requirement = cleanPromptValue(skill.requirement || '', 80);
    return [
      { category: 'SKILL_GAP' as const, competency: name, prompt: `İlan için ${name}${skill.requirement ? ` (${requirement})` : ''} bekleniyor. Bu alanda deneyiminiz varsa kanıtlayıcı bir örnek paylaşır mısınız; henüz deneyiminiz yoksa bu beceriyi bir projede nasıl edinip uygulayacağınızı anlatır mısınız?` },
      { category: 'SKILL_GAP' as const, competency: name, prompt: `${name} konusunda yeni bir göreve başlarken hangi öğrenme ve doğrulama adımlarını izlersiniz? Deneyiminiz varsa bunu destekleyen bir örnek ekleyin.` }
    ];
  });
  if (!gaps.length) {
    for (const requirement of input.job.requirements) {
      const name = cleanPromptValue(requirement.name);
      gaps.push({ category: 'SKILL_GAP', competency: name, prompt: `${name} gereksinimini karşılamak için kullandığınız yaklaşımı veya bu konuda deneyiminiz yoksa nasıl öğrenip uygulayacağınızı anlatır mısınız?` });
    }
  }

  const title = cleanPromptValue(input.job.title);
  const roleQuestions: InterviewQuestionOutput[] = [
    `“${title}” rolünde teslim tarihi yakınken belirsiz bir teknik gereksinim aldığınızı düşünün. Öncelikleri nasıl netleştirir, çözümü nasıl planlar ve paydaşları nasıl bilgilendirirsiniz?`,
    'Üretim ortamında önemli bir hata fark ettiğinizi varsayın. İlk adımlarınız, ekiple iletişiminiz ve kalıcı çözümü doğrulama biçiminiz ne olur?',
    `Bu ${title} pozisyonunda birden fazla önemli iş aynı anda geldiğinde önceliklerinizi hangi ölçütlerle belirler ve kararınızı ekiple nasıl paylaşırsınız?`,
    'Bir ekip arkadaşınız önerdiğiniz teknik çözüme katılmıyorsa seçenekleri nasıl değerlendirip ortak karara ulaşırsınız?',
    'Bir gereksinimin eksik veya çelişkili olduğunu fark ettiğinizde, geliştirmeye başlamadan önce hangi soruları sorarsınız?',
    `Yeni bir projede ${title} rolünü üstlendiğinizde ilk haftanızda sistemi ve başarı ölçütlerini anlamak için neler yaparsınız?`,
    'Canlıya alınan bir değişikliğin beklenmedik yan etkisi oldu. Etkiyi sınırlamak, kök nedeni bulmak ve tekrarını önlemek için nasıl ilerlersiniz?',
    'Kısıtlı zaman ve kaynakla kaliteyi korumanız gerektiğinde hangi ödünleşimleri yapar, riskleri nasıl görünür kılarsınız?',
    'Bir teknik yaklaşımın kullanıcı ihtiyacını gerçekten karşıladığını hangi veriler veya geri bildirimlerle doğrularsınız?',
    'Bir görevi tamamlamak için bilmediğiniz bir teknoloji veya alan gerektiğinde öğrenme planınızı ve ilerlemenizi nasıl yönetirsiniz?'
  ].map((prompt, index) => ({ category: 'ROLE_SCENARIO' as const, competency: index === 0 || index === 2 || index === 5 ? title : 'İş birliği ve problem çözme', prompt }));
  const banks = [seededShuffle(cvEvidence, `${input.seed}:cv`), seededShuffle(gaps, `${input.seed}:gap`), seededShuffle(roleQuestions, `${input.seed}:role`)];
  const preferredOrder = [0, 0, 1, 1, 2];
  const chosen: InterviewQuestionOutput[] = [];
  let bankIndexes = [0, 0, 0];
  for (let index = 0; index < input.questionCount; index += 1) {
    const preferred = preferredOrder[index % preferredOrder.length];
    const order = [preferred, (preferred + 1) % 3, (preferred + 2) % 3];
    let question: InterviewQuestionOutput | undefined;
    for (const bankIndex of order) {
      const bank = banks[bankIndex];
      while (bankIndexes[bankIndex] < bank.length) {
        const candidate = bank[bankIndexes[bankIndex]++];
        if (candidate && !chosen.some(item => item.prompt === candidate.prompt)) { question = candidate; break; }
      }
      if (question) break;
    }
    if (!question) throw new Error('Mülakat sorusu üretmek için yeterli aday/ilan verisi bulunamadı.');
    chosen.push(question);
  }
  return validateGeneratedQuestions({ questions: chosen }, input.questionCount);
}

function candidatePayload(session: any) {
  return {
    id: session.id, applicationId: session.applicationId, discoveredJobId: session.discoveredJobId, status: session.status,
    serverNow: new Date().toISOString(),
    invitedAt: session.invitedAt, deadlineAt: session.deadlineAt, startedAt: session.startedAt,
    submittedAt: session.submittedAt, timeLimitSeconds: session.timeLimitSeconds,
    questions: session.questions.map((question: any) => ({
      id: question.id, position: question.position, category: question.category, competency: question.competency,
      prompt: question.prompt, timeLimitSeconds: question.timeLimitSeconds,
      rubric: session.status === 'SUBMITTED' || session.discoveredJobId
        ? question.rubric
        : (question.rubric as any)?.difficulty ? { difficulty: (question.rubric as any).difficulty } : null,
      response: question.response ? { answer: question.response.answer, submittedAt: question.response.submittedAt, durationSeconds: question.response.durationSeconds } : null
    }))
  };
}

function expireIfNeeded(session: { status: InterviewSessionStatus; deadlineAt: Date; startedAt: Date | null; timeLimitSeconds: number }, now = new Date()) {
  if (session.status !== 'SUBMITTED' && session.status !== 'CANCELLED' &&
      (session.deadlineAt <= now || (session.startedAt && session.startedAt.getTime() + session.timeLimitSeconds * 1000 <= now.getTime()))) return true;
  return false;
}

export class InterviewService {
  static async createInvite(employerId: string, applicationId: string, options: { questionCount?: number; timeLimitMinutes?: number }) {
    const application = await prisma.application.findFirst({
      where: { id: applicationId, job: { company: { userId: employerId } } },
      include: { job: { include: { jobSkills: { include: { skill: true } } } }, user: { include: { cvs: { where: { analysisStatus: 'COMPLETED' }, take: 1, orderBy: { uploadedAt: 'desc' }, include: { aiAnalyses: { where: { status: 'COMPLETED' }, take: 1, orderBy: { createdAt: 'desc' } } } } } } }
    });
    if (!application) throw { statusCode: 404, message: 'Başvuru bulunamadı.' };
    if (!['SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED'].includes(application.status)) throw { statusCode: 409, message: 'Bu başvuru aşamasında online mülakat gönderilemez.' };

    const questionCount = 5;
    const timeLimitMinutes = options.timeLimitMinutes ?? 30;
    if (options.questionCount != null && (!Number.isInteger(options.questionCount) || options.questionCount < 1 || options.questionCount > 10) || !Number.isInteger(timeLimitMinutes) || timeLimitMinutes < 5 || timeLimitMinutes > 90) {
      throw { statusCode: 400, message: 'Süre 5–90 dakika aralığında olmalıdır.' };
    }
    const cv = application.user.cvs[0];
    const analysisRecord = cv?.aiAnalyses[0];
    const parsedCV = analysisRecord ? cvAnalysisResultSchema.safeParse(analysisRecord.rawResponse) : null;
    if (!cv || !analysisRecord || !parsedCV?.success) throw { statusCode: 409, message: 'Adayın doğrulanmış CV analizi bulunamadı. CV analizi tamamlandıktan sonra tekrar deneyin.' };

    const matchCandidates = await MatchService.getEmployerJobCandidates(employerId, application.jobId);
    const candidate = matchCandidates.find(item => item.applicationId === applicationId);
    if (!candidate?.analysis) throw { statusCode: 409, message: 'Aday için güncel yetkinlik eşleşmesi hesaplanamadı.' };
    const missingSkills = (candidate.analysis as any).missingSkills || (candidate.analysis as any).unverifiedSkills || [];
    const cvAnalysis = parsedCV.data;
    const questionTime = Math.max(60, Math.floor(timeLimitMinutes * 60 / questionCount));
    const seed = randomBytes(16).toString('hex');
    const sourceSnapshot = {
      cvId: cv.id, cvAnalysisId: analysisRecord.id, cvUploadedAt: cv.uploadedAt.toISOString(),
      cv: { summary: cvAnalysis.summary, skills: cvAnalysis.skills.map(({ name, level, evidenceText, section }) => ({ name, level, evidenceText, section })),
        experiences: cvAnalysis.experiences.map(({ position, company, description, sourceSnippet }) => ({ position, company, description, sourceSnippet })),
        projects: cvAnalysis.projects.map(({ title, description, technologies, sourceSnippet }) => ({ title, description, technologies, sourceSnippet })) },
      job: { id: application.job.id, title: application.job.title, description: application.job.description,
        requirements: application.job.jobSkills.map(({ skill, requiredLevel, importance }) => ({ name: skill.name, requiredLevel, importance })) },
      missingSkills: (Array.isArray(missingSkills) ? missingSkills : []).map((skill: any) => ({
        name: typeof skill === 'string' ? skill : skill?.name || skill?.skill?.name,
        requirement: skill?.requirement, importance: skill?.importance, reason: skill?.reason
      })).filter((skill: any) => typeof skill.name === 'string' && skill.name.trim().length > 0),
      matchScore: (candidate.analysis as any).score ?? null, seed, questionCount, timeLimitMinutes
    };
    const matchedSkillNames = ((candidate.analysis as any).matchedSkills || []).map((skill: any) => typeof skill === 'string' ? skill : skill?.name).filter((name: unknown): name is string => typeof name === 'string');
    const generated = await generateInterviewQuestions(cvAnalysis, {
      title: application.job.title, description: application.job.description,
      requirements: application.job.jobSkills.map(({ skill, requiredLevel, importance }) => ({ name: skill.name, requiredLevel, importance }))
    }, matchedSkillNames, sourceSnapshot.missingSkills.map((skill: any) => skill.name));

    const deadlineAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    try {
      return await prisma.$transaction(async tx => {
        const session = await tx.interviewSession.create({ data: {
          applicationId, status: 'INVITED', deadlineAt, timeLimitSeconds: timeLimitMinutes * 60,
          seed, sourceSnapshot: sourceSnapshot as Prisma.InputJsonValue, aiProvider: generated.provider, aiModel: generated.model,
          questions: { create: generated.questions.map((question, position) => ({ category: question.category, competency: question.topic, prompt: question.question, rubric: { id: question.id, difficulty: question.difficulty, expectedFocus: question.expected_key_points.join(' '), expected_key_points: question.expected_key_points }, position, timeLimitSeconds: questionTime })) }
        }, include: { questions: { orderBy: { position: 'asc' }, select: { id: true, position: true, category: true, competency: true, prompt: true, timeLimitSeconds: true } } } });
        if (application.status === 'SUBMITTED' || application.status === 'UNDER_REVIEW') {
          await tx.application.update({ where: { id: applicationId }, data: { status: 'INTERVIEW' } });
        }
        await tx.notification.create({ data: {
          userId: application.userId, type: 'INTERVIEW_INVITED', title: 'Online mülakat daveti',
          message: `${application.job.title} ilanı için çevrimiçi mülakat davetiniz hazır.`,
          link: `/seeker/interviews/${session.id}`
        } });
        return { id: session.id, applicationId: session.applicationId, status: session.status, invitedAt: session.invitedAt, deadlineAt: session.deadlineAt, timeLimitSeconds: session.timeLimitSeconds, questions: session.questions };
      });
    } catch (error) {
      console.error('[INTERVIEW_PERSIST_FAILED]', error);
      throw { statusCode: 500, message: 'Mülakat daveti kaydedilemedi. Lütfen yeniden deneyin.' };
    }
  }

  static async createInterviewFromDiscoveredJob(userId: string, discoveredJobId: string) {
    const { job, candidate } = await JobAgentService.getInterviewSource(userId, discoveredJobId);
    const matchedSkills = Array.isArray((job as any).matchedSkills) ? (job as any).matchedSkills as string[] : [];
    const missingSkills = Array.isArray((job as any).missingSkills) ? (job as any).missingSkills as string[] : [];
    const requiredSkills = [...new Set([...matchedSkills, ...missingSkills])];
    const requirements = Array.isArray((job as any).requirements) ? (job as any).requirements.map((item: any) => typeof item === 'string' ? { name: item } : item) : requiredSkills.map(name => ({ name }));
    const generated = await generateInterviewQuestions(candidate.parsed, { title: job.title, description: job.description, requirements }, matchedSkills, missingSkills);
    const seed = randomBytes(16).toString('hex');
    const timeLimitMinutes = 30;
    const deadlineAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return prisma.$transaction(async tx => {
      const session = await tx.interviewSession.create({ data: {
        discoveredJobId: job.id, status: 'INVITED', deadlineAt, timeLimitSeconds: timeLimitMinutes * 60,
        seed, sourceSnapshot: { discoveredJobId: job.id, job: { title: job.title, description: job.description, requiredSkills, matchedSkills, missingSkills }, cv: candidate.parsed } as Prisma.InputJsonValue,
        aiProvider: generated.provider, aiModel: generated.model,
        questions: { create: generated.questions.map((question, position) => ({
          category: question.category, competency: question.topic, prompt: question.question,
          rubric: { id: question.id, difficulty: question.difficulty, expectedFocus: question.expected_key_points.join(' '), expected_key_points: question.expected_key_points },
          position, timeLimitSeconds: 360
        })) }
      }, select: { id: true, status: true, deadlineAt: true } });
      await tx.notification.create({ data: { userId, type: 'INTERVIEW_INVITED', title: 'Teknik mülakatınız hazır', message: `${job.title} ilanı için 5 soruluk teknik mülakatınız hazır.`, link: `/seeker/interviews/${session.id}` } });
      return { sessionId: session.id, ...session };
    });
  }

  static async getEmployerSessions(employerId: string, applicationId: string) {
    const application = await prisma.application.findFirst({ where: { id: applicationId, job: { company: { userId: employerId } } }, select: { id: true } });
    if (!application) throw { statusCode: 404, message: 'Başvuru bulunamadı.' };
    return prisma.interviewSession.findMany({ where: { applicationId }, orderBy: { createdAt: 'desc' }, include: {
      questions: { orderBy: { position: 'asc' }, include: { response: true } }
    } });
  }

  static async getMySessions(userId: string) {
    const sessions = await prisma.interviewSession.findMany({ where: { OR: [{ application: { userId } }, { discoveredJob: { userId } }] }, orderBy: { createdAt: 'desc' }, include: {
      application: { select: { job: { select: { id: true, title: true, company: { select: { name: true } } } } } },
      discoveredJob: { select: { id: true, title: true, company: true, portal: true, jobUrl: true } },
      questions: { orderBy: { position: 'asc' }, include: { response: { select: { answer: true, submittedAt: true, durationSeconds: true } } } }
    } });
    const now = new Date();
    const normalized = await Promise.all(sessions.map(async session => {
      if (expireIfNeeded(session, now) && session.status !== 'EXPIRED') {
        await prisma.interviewSession.update({ where: { id: session.id }, data: { status: 'EXPIRED' } });
        session.status = 'EXPIRED';
      }
      return { ...candidatePayload(session), job: session.application?.job || (session.discoveredJob ? { id: session.discoveredJob.id, title: session.discoveredJob.title, company: { name: session.discoveredJob.company } } : null) };
    }));
    return normalized;
  }

  static async getCandidateSession(userId: string, sessionId: string) {
    const session = await prisma.interviewSession.findFirst({ where: { id: sessionId, OR: [{ application: { userId } }, { discoveredJob: { userId } }] }, include: {
      application: { select: { job: { select: { id: true, title: true, company: { select: { name: true } } } } } },
      discoveredJob: { select: { id: true, title: true, company: true } },
      questions: { orderBy: { position: 'asc' }, include: { response: { select: { answer: true, submittedAt: true, durationSeconds: true } } } }
    } });
    if (!session) throw { statusCode: 404, message: 'Mülakat bulunamadı.' };
    if (expireIfNeeded(session)) {
      if (session.status !== 'EXPIRED') await prisma.interviewSession.update({ where: { id: session.id }, data: { status: 'EXPIRED' } });
      return { ...candidatePayload({ ...session, status: 'EXPIRED' }), job: session.application?.job || (session.discoveredJob ? { id: session.discoveredJob.id, title: session.discoveredJob.title, company: { name: session.discoveredJob.company } } : null) };
    }
    return { ...candidatePayload(session), job: session.application?.job || (session.discoveredJob ? { id: session.discoveredJob.id, title: session.discoveredJob.title, company: { name: session.discoveredJob.company } } : null) };
  }

  static async start(userId: string, sessionId: string): Promise<any> {
    const session = await prisma.interviewSession.findFirst({ where: { id: sessionId, OR: [{ application: { userId } }, { discoveredJob: { userId } }] }, include: { questions: { orderBy: { position: 'asc' }, include: { response: { select: { answer: true, submittedAt: true, durationSeconds: true } } } } } });
    if (!session) throw { statusCode: 404, message: 'Mülakat bulunamadı.' };
    if (session.status === 'INVITED') {
      if (session.deadlineAt <= new Date()) {
        await prisma.interviewSession.update({ where: { id: session.id }, data: { status: 'EXPIRED' } });
        throw { statusCode: 410, message: 'Mülakat davetinin süresi dolmuş.' };
      }
      const updated = await prisma.interviewSession.updateMany({ where: { id: session.id, status: 'INVITED' }, data: { status: 'IN_PROGRESS', startedAt: new Date() } });
      if (!updated.count) return this.start(userId, sessionId);
      session.status = 'IN_PROGRESS'; session.startedAt = new Date();
      const firstQuestion = session.questions[0];
      if (firstQuestion) await prisma.interviewQuestion.updateMany({ where: { id: firstQuestion.id, startedAt: null }, data: { startedAt: new Date() } });
    }
    if (session.status !== 'IN_PROGRESS') throw { statusCode: 409, message: 'Bu mülakat başlatılamaz.' };
    if (expireIfNeeded(session)) {
      await prisma.interviewSession.update({ where: { id: session.id }, data: { status: 'EXPIRED' } });
      throw { statusCode: 410, message: 'Mülakat süresi dolmuş.' };
    }
    return candidatePayload(session);
  }

  static async startQuestion(userId: string, sessionId: string, questionId: string) {
    const session = await prisma.interviewSession.findFirst({ where: { id: sessionId, OR: [{ application: { userId } }, { discoveredJob: { userId } }], questions: { some: { id: questionId } } }, include: { questions: { orderBy: { position: 'asc' }, select: { id: true, position: true, startedAt: true, response: { select: { id: true } } } } } });
    if (!session) throw { statusCode: 404, message: 'Mülakat sorusu bulunamadı.' };
    if (session.status !== 'IN_PROGRESS') throw { statusCode: 409, message: 'Mülakat yanıt kabul etmiyor.' };
    if (expireIfNeeded(session)) {
      await prisma.interviewSession.update({ where: { id: sessionId }, data: { status: 'EXPIRED' } });
      throw { statusCode: 410, message: 'Mülakat süresi dolmuş.' };
    }
    const question = session.questions.find(item => item.id === questionId)!;
    if (session.questions.some(item => item.position < question.position && !item.response)) throw { statusCode: 409, message: 'Önce önceki soruları yanıtlayın.' };
    if (question.response) return { startedAt: question.startedAt };
    if (!question.startedAt) await prisma.interviewQuestion.updateMany({ where: { id: questionId, startedAt: null }, data: { startedAt: new Date() } });
    return { startedAt: question.startedAt || new Date() };
  }

  static async saveResponse(userId: string, sessionId: string, questionId: string, answer: string) {
    const session = await prisma.interviewSession.findFirst({ where: { id: sessionId, OR: [{ application: { userId } }, { discoveredJob: { userId } }], questions: { some: { id: questionId } } }, include: { questions: { where: { id: questionId }, select: { id: true, timeLimitSeconds: true, startedAt: true } } } });
    if (!session) throw { statusCode: 404, message: 'Mülakat sorusu bulunamadı.' };
    if (session.status !== 'IN_PROGRESS') throw { statusCode: 409, message: 'Mülakat yanıt kabul etmiyor.' };
    if (expireIfNeeded(session)) {
      await prisma.interviewSession.update({ where: { id: sessionId }, data: { status: 'EXPIRED' } });
      throw { statusCode: 410, message: 'Mülakat süresi dolmuş.' };
    }
    const question = session.questions[0];
    if (!question.startedAt) throw { statusCode: 409, message: 'Önce mülakat sorusunu başlatın.' };
    const durationSeconds = question.startedAt ? Math.max(0, Math.min(Math.floor((Date.now() - question.startedAt.getTime()) / 1000), question.timeLimitSeconds)) : null;
    return prisma.interviewResponse.upsert({ where: { questionId }, create: { questionId, answer, durationSeconds }, update: { answer, durationSeconds } });
  }

  static async submit(userId: string, sessionId: string) {
    const session = await prisma.interviewSession.findFirst({ where: { id: sessionId, OR: [{ application: { userId } }, { discoveredJob: { userId } }] }, include: {
      application: { select: { job: { select: { title: true, company: { select: { userId: true } } } } } },
      discoveredJob: { select: { title: true } },
      questions: { include: { response: true } }
    } });
    if (!session) throw { statusCode: 404, message: 'Mülakat bulunamadı.' };
    if (session.status !== 'IN_PROGRESS') throw { statusCode: 409, message: 'Bu mülakat teslim edilemez.' };
    if (expireIfNeeded(session)) {
      await prisma.interviewSession.update({ where: { id: sessionId }, data: { status: 'EXPIRED' } });
      throw { statusCode: 410, message: 'Mülakat süresi dolmuş.' };
    }
    const missing = session.questions.filter(question => !question.response);
    if (missing.length) throw { statusCode: 400, message: `Teslimden önce ${missing.length} soruyu daha yanıtlayın.` };
    const submittedAt = new Date();
    return prisma.$transaction(async tx => {
      const updated = await tx.interviewSession.updateMany({ where: { id: sessionId, status: 'IN_PROGRESS' }, data: { status: 'SUBMITTED', submittedAt } });
      if (!updated.count) throw { statusCode: 409, message: 'Mülakat durumu değişti. Sayfayı yenileyin.' };
      if (session.application?.job) await tx.notification.create({ data: {
        userId: session.application.job.company.userId, type: 'INTERVIEW_SUBMITTED', title: 'Aday mülakatı tamamladı',
        message: `${session.application.job.title} ilanındaki aday çevrimiçi mülakatını teslim etti.`, link: `/employer/applications`
      } });
      return { id: sessionId, status: 'SUBMITTED', submittedAt };
    });
  }

  static async evaluate(employerId: string, sessionId: string, employerScore: number | null, employerNotes: string | null, questionScores: Array<{ questionId: string; score: number }> = []) {
    const session = await prisma.interviewSession.findFirst({ where: { id: sessionId, application: { job: { company: { userId: employerId } } } }, select: {
      id: true, status: true, employerScore: true, evaluatedAt: true,
      application: { select: { userId: true, job: { select: { title: true } } } },
      questions: { select: { id: true } }
    } });
    if (!session) throw { statusCode: 404, message: 'Mülakat bulunamadı.' };
    if (!session.application) throw { statusCode: 409, message: 'Ajan üzerinden oluşturulan mülakatı işveren değerlendiremez.' };
    const evaluatedApplication = session.application;
    if (session.status !== 'SUBMITTED') throw { statusCode: 409, message: 'Yalnızca tamamlanan mülakatlar değerlendirilebilir.' };
    const questionIds = new Set(session.questions.map(question => question.id));
    if (questionScores.some(item => !questionIds.has(item.questionId)) || new Set(questionScores.map(item => item.questionId)).size !== questionScores.length) {
      throw { statusCode: 400, message: 'Değerlendirme geçersiz mülakat soruları içeriyor.' };
    }
    const average = questionScores.length ? Math.round(questionScores.reduce((sum, item) => sum + item.score, 0) / questionScores.length) : employerScore;
    const shouldNotify = !session.evaluatedAt || session.employerScore !== average;
    return prisma.$transaction(async tx => {
      for (const item of questionScores) {
        await tx.interviewResponse.updateMany({ where: { questionId: item.questionId }, data: { employerScore: item.score } });
      }
      const updated = await tx.interviewSession.update({ where: { id: sessionId }, data: { employerScore: average, employerNotes, evaluatedAt: new Date() } });
      if (shouldNotify) await tx.notification.create({ data: {
        userId: evaluatedApplication.userId, type: 'INTERVIEW_EVALUATED', title: 'Mülakatınız değerlendirildi',
        message: average == null ? 'İşveren çevrimiçi mülakatınızı değerlendirdi.' : `İşveren çevrimiçi mülakatınızı değerlendirdi. Genel puanınız: ${average}/100.`,
        link: `/seeker/interviews/${sessionId}`
      } });
      return updated;
    });
  }
}
