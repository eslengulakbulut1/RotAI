import { randomUUID } from 'node:crypto';
import { prisma } from '../config/prisma';
import { cvAnalysisResultSchema } from './ai.service';
import { calculateDeterministicMatch, extractDescriptionRequirements } from './match.service';
import { JobAgentService } from './job-agent.service';

export class AutoApplicationService {
  static queueForJob(jobId: string) {
    setTimeout(() => {
      void this.applyForJob(jobId).catch(error => {
        console.warn('[LOCAL_AUTO_APPLY_FAILED]', { jobId, error: error?.message || String(error) });
      });
    }, 0);
  }

  static async applyForJob(jobId: string) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: { company: true, jobSkills: { include: { skill: true } } }
    });
    if (!job || job.status !== 'ACTIVE') return;

    const [preferences, knownSkills] = await Promise.all([
      prisma.agentPreference.findMany({
        where: { autoApplyEnabled: true, user: { role: 'JOB_SEEKER' } },
        include: {
          user: {
            select: {
              id: true, email: true,
              profile: { select: { firstName: true, lastName: true } },
              cvs: { where: { analysisStatus: 'COMPLETED' }, take: 1, orderBy: { uploadedAt: 'desc' }, include: {
                aiAnalyses: { where: { status: 'COMPLETED' }, take: 1, orderBy: { createdAt: 'desc' } },
                cvSkills: { include: { skill: true } }, projects: true, experiences: true, educations: true, certificates: true
              } }
            }
          }
        }
      }),
      prisma.skill.findMany({ select: { name: true, standardizedName: true } })
    ]);
    const requirements = extractDescriptionRequirements(job.description, knownSkills, job.jobSkills.map(item => ({
      name: item.skill.name, standardizedName: item.skill.standardizedName, requiredLevel: item.requiredLevel, importance: item.importance
    })));

    for (const preference of preferences) {
      const candidate = preference.user;
      const cv = candidate.cvs[0];
      const raw = cv?.aiAnalyses[0]?.rawResponse;
      if (!cv || !raw) continue;
      const parsed = cvAnalysisResultSchema.safeParse(raw);
      if (!parsed.success) continue;
      const match = calculateDeterministicMatch(parsed.data, requirements, {
        cvSkills: cv.cvSkills.map(item => ({ name: item.skill.name, standardizedName: item.skill.standardizedName, evidenceText: item.evidenceText, source: item.source })),
        projects: cv.projects, experiences: cv.experiences, educations: cv.educations, certificates: cv.certificates
      }, { title: job.title, description: job.description, experienceLevel: job.experienceLevel });
      if (match.score == null || match.score < preference.minMatchScore) continue;

      const applicationId = randomUUID();
      const applicantName = `${candidate.profile?.firstName || ''} ${candidate.profile?.lastName || ''}`.trim() || candidate.email;
      try {
        await prisma.$transaction(async tx => {
          await tx.application.create({ data: {
            id: applicationId, userId: candidate.id, jobId: job.id, status: 'SUBMITTED', autoApplied: true,
            coverNote: `Otomatik başvuru · CV uyumu %${match.score}`
          } });
          await tx.notification.createMany({ data: [
            { userId: candidate.id, type: 'APPLICATION_STATUS', title: 'Otomatik başvuru yapıldı', message: `Otomatik başvuru yapıldı: ${job.title} - ${job.company.name}`, link: '/seeker/applications' },
            { userId: job.company.userId, type: 'APPLICATION_STATUS', title: 'Yeni başvuru', message: `Yeni başvuru: ${applicantName} -> ${job.title}`, link: '/employer/applications' }
          ] });
        });
      } catch (error: any) {
        if (error?.code === 'P2002') continue;
        throw error;
      }

      void JobAgentService.postAutoApplyWebhook({
        event: 'auto_apply', jobId: job.id, jobTitle: job.title, company: job.company.name,
        candidateId: candidate.id, candidateEmail: candidate.email, matchScore: match.score,
        applicationId, timestamp: new Date().toISOString()
      }).catch(error => console.warn('[N8N_AUTO_APPLY_WEBHOOK_FAILED]', error?.message || 'unavailable'));
    }
  }
}
