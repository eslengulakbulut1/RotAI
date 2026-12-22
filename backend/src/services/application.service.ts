import { prisma } from '../config/prisma';
import { ApplicationStatus } from '@prisma/client';

export class ApplicationService {
  static async createApplication(userId: string, jobId: string, coverNote?: string) {
    const existingApplication = await prisma.application.findUnique({
      where: {
        userId_jobId: { userId, jobId }
      }
    });

    if (existingApplication) {
      throw { statusCode: 400, message: 'Bu ilana zaten başvurdunuz.' };
    }

    const application = await prisma.application.create({
      data: {
        userId,
        jobId,
        coverNote,
        status: ApplicationStatus.SUBMITTED
      },
      include: {
        job: { include: { company: true } },
        user: { include: { profile: true } }
      }
    });

    return application;
  }

  static async getApplicationsForUser(userId: string, role: string) {
    if (role === 'EMPLOYER') {
      const company = await prisma.company.findUnique({ where: { userId } });
      if (!company) return [];

      return prisma.application.findMany({
        where: { job: { companyId: company.id } },
        orderBy: { appliedAt: 'desc' },
        include: {
          job: true,
          interviewSessions: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, employerScore: true } },
          user: {
            select: {
              id: true, email: true, profile: true,
              cvs: { take: 1, orderBy: { uploadedAt: 'desc' }, select: {
                id: true, fileName: true, fileType: true, fileSize: true, analysisStatus: true, overallScore: true, uploadedAt: true,
                cvSkills: { include: { skill: true } },
                aiAnalyses: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, score: true, summary: true, strengths: true, weaknesses: true, recommendations: true, createdAt: true } }
              } }
            }
          }
        }
      });
    } else {
      const [localApplications, appliedDiscoveredJobs] = await Promise.all([
        prisma.application.findMany({
          where: { userId },
          orderBy: { appliedAt: 'desc' },
          include: {
            job: { include: { company: true } }
          }
        }),
        prisma.discoveredJob.findMany({
          where: { userId, status: 'APPLIED' },
          orderBy: [{ appliedAt: 'desc' }, { createdAt: 'desc' }]
        })
      ]);

      const normalizedLocal = localApplications.map(app => ({
        ...app,
        source: 'local' as const,
        isExternal: false
      }));

      const normalizedExternal = appliedDiscoveredJobs.map(job => {
        const appliedDate = job.appliedAt || job.updatedAt || job.createdAt;
        return {
          id: `discovered-${job.id}`,
          discoveredJobId: job.id,
          jobId: job.id,
          userId: job.userId,
          status: ApplicationStatus.SUBMITTED,
          autoApplied: job.autoApplied === true,
          appliedAt: appliedDate,
          coverNote: job.generatedCoverLetter || null,
          matchScore: job.matchScore,
          matchingSkills: job.matchedSkills || [],
          missingSkills: job.missingSkills || [],
          source: 'discovered' as const,
          isExternal: true,
          portal: job.portal,
          externalUrl: job.jobUrl,
          location: job.location || null,
          job: {
            id: job.id,
            title: job.title,
            location: job.location || '',
            company: {
              name: job.company,
              logo: null
            }
          }
        };
      });

      return [...normalizedLocal, ...normalizedExternal].sort((a, b) => {
        const timeA = a.appliedAt ? new Date(a.appliedAt).getTime() : 0;
        const timeB = b.appliedAt ? new Date(b.appliedAt).getTime() : 0;
        return timeB - timeA;
      });
    }
  }

  static async getApplicationById(id: string, requesterId: string, requesterRole: string) {
    const existingApplication = await prisma.application.findUnique({
      where: { id },
      include: {
        job: { include: { company: true } },
        user: {
          select: {
            id: true, email: true, profile: true,
            cvs: {
              take: 1,
              orderBy: { uploadedAt: 'desc' },
              select: {
                id: true, fileName: true, fileType: true, fileSize: true, analysisStatus: true, overallScore: true, uploadedAt: true,
                cvSkills: { include: { skill: true } },
                aiAnalyses: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, score: true, summary: true, strengths: true, weaknesses: true, recommendations: true, createdAt: true } }
              }
            }
          }
        }
      }
    });

    if (!existingApplication) {
      throw { statusCode: 404, message: 'Başvuru bulunamadı.' };
    }

    const canView = requesterRole === 'EMPLOYER'
      ? existingApplication.job.company.userId === requesterId
      : requesterRole === 'JOB_SEEKER' && existingApplication.userId === requesterId;
    if (!canView) {
      // Conceal whether another user's application exists.
      throw { statusCode: 404, message: 'Başvuru bulunamadı.' };
    }

    return existingApplication;
  }

  static async updateApplicationStatus(id: string, status: ApplicationStatus, requesterId: string) {
    const existingApplication = await prisma.application.findUnique({
      where: { id },
      include: { job: { include: { company: true } } }
    });
    if (!existingApplication) {
      throw { statusCode: 404, message: 'Başvuru bulunamadı.' };
    }
    if (existingApplication.job.company.userId !== requesterId) {
      throw { statusCode: 404, message: 'Başvuru bulunamadı.' };
    }

    return prisma.$transaction(async tx => {
      const application = await tx.application.update({
        where: { id }, data: { status },
        include: { job: true, user: { include: { profile: true } } }
      });
      if (existingApplication.status !== status) {
        const statusLabels: Record<ApplicationStatus, string> = {
          SUBMITTED: 'Başvuruldu', UNDER_REVIEW: 'İnceleniyor', INTERVIEW: 'Mülakat', ACCEPTED: 'Olumlu', REJECTED: 'Olumsuz'
        };
        await tx.notification.create({ data: {
          userId: existingApplication.userId, type: 'APPLICATION_STATUS', title: 'Başvuru durumunuz güncellendi',
          message: `${application.job.title} ilanındaki başvurunuzun durumu: ${statusLabels[status]}.`,
          link: '/seeker/applications'
        } });
      }
      return application;
    });
  }
}
