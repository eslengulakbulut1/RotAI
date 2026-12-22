import { createHash } from 'node:crypto';
import { Prisma, ScreeningRecommendation } from '@prisma/client';
import { prisma } from '../config/prisma';
import { MatchService, MATCH_ALGORITHM_VERSION } from './match.service';

const DEFAULT_SETTINGS = { minimumMatchScore: 70, technicalInterviewQuota: 10 } as const;
type ScreeningSettings = { minimumMatchScore: number; technicalInterviewQuota: number };
type MatchCandidate = Awaited<ReturnType<typeof MatchService.getEmployerJobCandidates>>[number];
type PreviewCandidate = {
  applicationId: string;
  userId: string;
  email: string;
  profile: unknown;
  applicationStatus: string;
  appliedAt: Date | string;
  cvStatus: string;
  cvFileName: string | null;
  matchScore: number | null;
  matchedSkills: unknown[];
  missingSkills: unknown[];
  categoryScores: unknown;
  recommendation: ScreeningRecommendation;
  reason: string;
  rankAmongQualified: number | null;
  decisionId?: string;
};

function compareStable(a: { appliedAt: Date | string; applicationId: string }, b: { appliedAt: Date | string; applicationId: string }) {
  const dateDifference = new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime();
  if (dateDifference !== 0) return dateDifference;
  return a.applicationId < b.applicationId ? -1 : a.applicationId > b.applicationId ? 1 : 0;
}

function hashInput(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function getScoreSnapshot(candidate: PreviewCandidate) {
  const skillNames = (items: unknown[]) => items.map((item: any) => typeof item?.name === 'string' ? item.name : '').filter(Boolean);
  return {
    matchScore: candidate.matchScore,
    categoryScores: candidate.categoryScores,
    matchedSkillNames: skillNames(candidate.matchedSkills),
    missingSkillNames: skillNames(candidate.missingSkills),
    cvStatus: candidate.cvStatus
  };
}

export class ScreeningService {
  private static async getOwnedJob(userId: string, jobId: string) {
    const job = await prisma.job.findFirst({
      where: { id: jobId, company: { userId } },
      select: {
        id: true,
        title: true,
        description: true,
        experienceLevel: true,
        jobSkills: { include: { skill: true } }
      }
    });
    if (!job) throw { statusCode: 404, message: 'İş ilanı bulunamadı.' };
    return job;
  }

  static async getSettings(userId: string, jobId: string) {
    await this.getOwnedJob(userId, jobId);
    const config = await prisma.jobScreeningConfig.findUnique({ where: { jobId } });
    return { jobId, ...DEFAULT_SETTINGS, ...config };
  }

  static async updateSettings(userId: string, jobId: string, settings: ScreeningSettings) {
    await this.getOwnedJob(userId, jobId);
    const config = await prisma.jobScreeningConfig.upsert({
      where: { jobId },
      create: { jobId, ...settings },
      update: settings
    });
    return config;
  }

  private static async calculateCurrentPreview(userId: string, jobId: string, settings?: ScreeningSettings) {
    const job = await this.getOwnedJob(userId, jobId);
    const storedSettings = settings ? null : await prisma.jobScreeningConfig.findUnique({ where: { jobId } });
    const effectiveSettings = settings || {
      minimumMatchScore: storedSettings?.minimumMatchScore ?? DEFAULT_SETTINGS.minimumMatchScore,
      technicalInterviewQuota: storedSettings?.technicalInterviewQuota ?? DEFAULT_SETTINGS.technicalInterviewQuota
    };
    // Reuse the existing owner-scoped deterministic matcher; CV.overallScore is never read here.
    const sourceCandidates = await MatchService.getEmployerJobCandidates(userId, jobId);
    const candidates: PreviewCandidate[] = sourceCandidates.map((candidate: MatchCandidate) => {
      const analysis = candidate.analysis as any;
      const rawScore = analysis?.score;
      const matchScore = typeof rawScore === 'number' && Number.isInteger(rawScore) && rawScore >= 0 && rawScore <= 100
        ? rawScore
        : null;
      return {
        applicationId: candidate.applicationId,
        userId: candidate.userId,
        email: candidate.email,
        profile: candidate.profile,
        applicationStatus: candidate.status,
        autoApplied: candidate.autoApplied,
        appliedAt: candidate.appliedAt,
        cvStatus: candidate.cvStatus,
        cvFileName: candidate.cvFileName,
        matchScore,
        matchedSkills: analysis?.matchedSkills || [],
        missingSkills: analysis?.missingSkills || analysis?.unverifiedSkills || [],
        categoryScores: analysis?.categoryScores || null,
        recommendation: ScreeningRecommendation.REVIEW_REQUIRED,
        reason: '',
        rankAmongQualified: null
      };
    });

    const ranked = candidates.filter(candidate => candidate.matchScore !== null)
      .sort((a, b) => (b.matchScore! - a.matchScore!) || compareStable(a, b));
    const qualified = ranked.filter(candidate => candidate.matchScore! >= effectiveSettings.minimumMatchScore);
    const qualifiedRank = new Map(qualified.map((candidate, index) => [candidate.applicationId, index + 1]));

    for (const candidate of candidates) {
      const score = candidate.matchScore;
      if (score === null) {
        candidate.recommendation = ScreeningRecommendation.REVIEW_REQUIRED;
        candidate.reason = candidate.cvStatus === 'MISSING'
          ? 'Kullanılabilir CV kaydı bulunmadığı için ilan uyum puanı hesaplanamadı; otomatik eleme önerilmedi.'
          : candidate.cvStatus !== 'COMPLETED'
            ? `CV analiz durumu ${candidate.cvStatus}; puan hesaplanamadı ve otomatik eleme önerilmedi.`
            : 'İlan uyum puanı hesaplanamadı; otomatik eleme önerilmedi.';
        continue;
      }
      if (score < effectiveSettings.minimumMatchScore) {
        candidate.recommendation = ScreeningRecommendation.REJECTION_RECOMMENDED;
        candidate.reason = `İlan uyum puanı ${score}, minimum eşik ${effectiveSettings.minimumMatchScore} puanın altında.`;
        continue;
      }
      const rank = qualifiedRank.get(candidate.applicationId)!;
      candidate.rankAmongQualified = rank;
      if (rank <= effectiveSettings.technicalInterviewQuota) {
        candidate.recommendation = ScreeningRecommendation.INTERVIEW_RECOMMENDED;
        candidate.reason = `İlan uyum puanı ${score} eşik değerini karşılıyor ve eşik üstündeki adaylar arasında ${rank}. sırada; kontenjan ${effectiveSettings.technicalInterviewQuota}.`;
      } else {
        candidate.recommendation = ScreeningRecommendation.WAITLIST;
        candidate.reason = `İlan uyum puanı ${score} eşik değerini karşılıyor ancak eşik üstündeki adaylar arasında ${rank}. sırada; kontenjan ${effectiveSettings.technicalInterviewQuota}.`;
      }
    }

    candidates.sort((a, b) => {
      if (a.matchScore === null && b.matchScore !== null) return 1;
      if (a.matchScore !== null && b.matchScore === null) return -1;
      if (a.matchScore !== null && b.matchScore !== null && a.matchScore !== b.matchScore) return b.matchScore - a.matchScore;
      return compareStable(a, b);
    });

    const inputFingerprint = hashInput({
      algorithmVersion: MATCH_ALGORITHM_VERSION,
      settings: effectiveSettings,
      job: {
        id: job.id,
        title: job.title,
        description: job.description,
        experienceLevel: job.experienceLevel,
        skills: job.jobSkills.map(item => ({ name: item.skill.name, standardizedName: item.skill.standardizedName, requiredLevel: item.requiredLevel, importance: item.importance }))
          .sort((a, b) => a.name.localeCompare(b.name))
      },
      candidates: candidates.map(candidate => ({
        applicationId: candidate.applicationId,
        applicationStatus: candidate.applicationStatus,
        appliedAt: new Date(candidate.appliedAt).toISOString(),
        cvStatus: candidate.cvStatus,
        score: candidate.matchScore,
        matchedSkills: [...candidate.matchedSkills].sort((a: any, b: any) => String(a?.name || '').localeCompare(String(b?.name || ''))),
        missingSkills: [...candidate.missingSkills].sort((a: any, b: any) => String(a?.name || '').localeCompare(String(b?.name || ''))),
        categoryScores: candidate.categoryScores
      }))
    });

    return { jobId, settings: effectiveSettings, algorithmVersion: MATCH_ALGORITHM_VERSION, inputFingerprint, candidates };
  }

  private static groupCandidates(candidates: PreviewCandidate[]) {
    return {
      interviewRecommended: candidates.filter(item => item.recommendation === ScreeningRecommendation.INTERVIEW_RECOMMENDED),
      waitlist: candidates.filter(item => item.recommendation === ScreeningRecommendation.WAITLIST),
      rejectionRecommended: candidates.filter(item => item.recommendation === ScreeningRecommendation.REJECTION_RECOMMENDED),
      reviewRequired: candidates.filter(item => item.recommendation === ScreeningRecommendation.REVIEW_REQUIRED)
    };
  }

  static async createPreview(userId: string, jobId: string) {
    const preview = await this.calculateCurrentPreview(userId, jobId);
    const run = await prisma.$transaction(async tx => {
      const savedRun = await tx.screeningRun.upsert({
        where: { jobId_inputFingerprint: { jobId, inputFingerprint: preview.inputFingerprint } },
        create: {
          jobId,
          minimumMatchScore: preview.settings.minimumMatchScore,
          technicalInterviewQuota: preview.settings.technicalInterviewQuota,
          algorithmVersion: preview.algorithmVersion,
          inputFingerprint: preview.inputFingerprint
        },
        update: {}
      });
      if (preview.candidates.length) {
        await tx.screeningDecision.createMany({
          data: preview.candidates.map(candidate => ({
            screeningRunId: savedRun.id,
            applicationId: candidate.applicationId,
            matchScore: candidate.matchScore,
            algorithmVersion: preview.algorithmVersion,
            recommendation: candidate.recommendation,
            reason: candidate.reason,
            scoreSnapshot: getScoreSnapshot(candidate) as Prisma.InputJsonValue
          })),
          skipDuplicates: true
        });
      }
      const decisions = await tx.screeningDecision.findMany({ where: { screeningRunId: savedRun.id } });
      return { savedRun, decisions };
    });
    const decisionByApplication = new Map(run.decisions.map(decision => [decision.applicationId, decision]));
    const candidates = preview.candidates.map(candidate => ({
      ...candidate,
      decisionId: decisionByApplication.get(candidate.applicationId)?.id
    }));
    return {
      previewId: run.savedRun.id,
      createdAt: run.savedRun.createdAt,
      ...preview,
      candidates,
      groups: this.groupCandidates(candidates)
    };
  }

  static async getCurrentCandidates(userId: string, jobId: string) {
    const preview = await this.calculateCurrentPreview(userId, jobId);
    const run = await prisma.screeningRun.findUnique({
      where: { jobId_inputFingerprint: { jobId, inputFingerprint: preview.inputFingerprint } },
      include: { decisions: true }
    });
    if (!run) throw { statusCode: 409, message: 'Henüz güncel ön eleme verisi yok. Ön eleme ön izlemesini çalıştırarak sonuçları yenileyin.' };
    const decisionByApplication = new Map(run.decisions.map((decision: any) => [decision.applicationId, decision]));
    if (decisionByApplication.size !== preview.candidates.length) {
      throw { statusCode: 409, message: 'Ön izleme karar kayıtları eksik veya güncel değil. Ön izlemeyi yeniden çalıştırın.' };
    }
    const candidates = preview.candidates.map(candidate => {
      const decision: any = decisionByApplication.get(candidate.applicationId);
      if (!decision || decision.algorithmVersion !== preview.algorithmVersion) {
        throw { statusCode: 409, message: 'Ön izleme algoritma sürümü güncel değil. Ön izlemeyi yeniden çalıştırın.' };
      }
      return { ...candidate, recommendation: decision.recommendation, reason: decision.reason, decisionId: decision.id };
    });
    return {
      previewId: run.id,
      createdAt: run.createdAt,
      ...preview,
      candidates,
      groups: this.groupCandidates(candidates)
    };
  }
}
