import { prisma } from '../config/prisma';
import { WorkType, EmploymentType } from '@prisma/client';
import { AutoApplicationService } from './auto-application.service';

export class JobService {
  static async getJobsForEmployer(userId: string) {
    return prisma.job.findMany({
      where: { company: { userId } },
      orderBy: { createdAt: 'desc' },
      include: { company: true, jobSkills: { include: { skill: true } }, _count: { select: { applications: true } } }
    });
  }
  static async getAllJobs(filters?: { search?: string; location?: string; workType?: string; status?: string; seekerUserId?: string }) {
    const where: any = {};

    if (filters?.status) {
      where.status = filters.status;
    } else {
      where.status = 'ACTIVE';
    }

    if (filters?.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
        { company: { name: { contains: filters.search, mode: 'insensitive' } } }
      ];
    }

    if (filters?.location) {
      where.location = { contains: filters.location, mode: 'insensitive' };
    }

    if (filters?.workType) {
      where.workType = filters.workType as WorkType;
    }

    const jobs = await prisma.job.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        company: true,
        jobSkills: { include: { skill: true } },
        _count: { select: { applications: true } }
      }
    });

    const normalizedLocal = jobs.map(job => ({
      ...job,
      source: 'local' as const,
      isExternal: false
    }));

    if (!filters?.seekerUserId || (filters.status && filters.status !== 'ACTIVE')) {
      return normalizedLocal;
    }

    const discoveredWhere: any = {
      userId: filters.seekerUserId,
      status: { not: 'SKIPPED' }
    };
    if (filters.search) {
      discoveredWhere.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
        { company: { contains: filters.search, mode: 'insensitive' } }
      ];
    }
    if (filters.location) {
      discoveredWhere.location = { contains: filters.location, mode: 'insensitive' };
    }

    const discoveredJobs = await prisma.discoveredJob.findMany({
      where: discoveredWhere,
      orderBy: [{ matchScore: 'desc' }, { createdAt: 'desc' }]
    });

    const normalizedExternal = discoveredJobs
      .map(job => {
        const inferredWorkType = /uzaktan|remote/i.test(`${job.location || ''} ${job.title}`)
          ? 'REMOTE'
          : /hibrit|hybrid/i.test(`${job.location || ''} ${job.title}`)
          ? 'HYBRID'
          : 'ONSITE';
        const skillNames = [...new Set([...(job.matchedSkills || []), ...(job.missingSkills || [])].filter(Boolean))];
        return {
          id: `discovered-${job.id}`,
          discoveredJobId: job.id,
          title: job.title,
          description: job.description,
          location: job.location || 'Belirtilmedi',
          workType: inferredWorkType,
          employmentType: 'FULL_TIME',
          experienceLevel: 'Belirtilmedi',
          salaryMin: null,
          salaryMax: null,
          department: job.portal,
          status: 'ACTIVE',
          createdAt: job.createdAt,
          company: { name: job.company, logo: null },
          jobSkills: skillNames.map(name => ({ skill: { name } })),
          _count: { applications: 0 },
          source: 'discovered' as const,
          isExternal: true,
          platform: job.portal,
          portal: job.portal,
          externalUrl: job.jobUrl,
          matchScore: job.matchScore,
          autoApplied: job.autoApplied === true
        };
      })
      .filter(job => !filters.workType || job.workType === filters.workType);

    return [...normalizedLocal, ...normalizedExternal];
  }

  static async getJobById(jobId: string) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        company: true,
        jobSkills: { include: { skill: true } },
        _count: { select: { applications: true } }
      }
    });

    if (!job) {
      throw { statusCode: 404, message: 'İş ilanı bulunamadı.' };
    }

    return job;
  }

  static async createJob(userId: string, data: any) {
    // Ensure company exists for user
    let company = await prisma.company.findUnique({ where: { userId } });
    if (!company) {
      company = await prisma.company.create({
        data: {
          userId,
          name: 'Şirketiniz',
          description: 'Otomatik oluşturulmuş şirket profili.'
        }
      });
    }

    const { skillIds, ...jobData } = data;

    const newJob = await prisma.job.create({
      data: {
        companyId: company.id,
        title: jobData.title,
        description: jobData.description,
        location: jobData.location,
        workType: jobData.workType || WorkType.HYBRID,
        employmentType: jobData.employmentType || EmploymentType.FULL_TIME,
        salaryMin: jobData.salaryMin ? Number(jobData.salaryMin) : undefined,
        salaryMax: jobData.salaryMax ? Number(jobData.salaryMax) : undefined,
        experienceLevel: jobData.experienceLevel || 'Mid Level',
        ...(skillIds && skillIds.length > 0
          ? {
              jobSkills: {
                create: skillIds.map((sId: string) => ({
                  skillId: sId,
                  requiredLevel: 'Intermediate',
                  importance: 'HIGH'
                }))
              }
            }
          : {}),
        screeningConfig: { create: {} }
      },
      include: {
        company: true,
        jobSkills: { include: { skill: true } }
      }
    });

    if (newJob.status === 'ACTIVE') AutoApplicationService.queueForJob(newJob.id);
    return newJob;
  }

  static async updateJob(userId: string, jobId: string, data: any) {
    const job = await this.getJobById(jobId);

    if (job.company.userId !== userId) {
      throw { statusCode: 403, message: 'Bu ilanı düzenleme yetkiniz yok.' };
    }

    const { skillIds, ...fields } = data;
    const updatedJob = await prisma.job.update({
      where: { id: jobId },
      data: {
        ...fields,
        ...(skillIds ? { jobSkills: { deleteMany: {}, create: skillIds.map((skillId: string) => ({ skillId, requiredLevel: 'Intermediate', importance: 'HIGH' })) } } : {})
      },
      include: {
        company: true,
        jobSkills: { include: { skill: true } }
      }
    });

    if (updatedJob.status === 'ACTIVE' && job.status !== 'ACTIVE') AutoApplicationService.queueForJob(updatedJob.id);
    return updatedJob;
  }

  static async deleteJob(userId: string, jobId: string) {
    const job = await this.getJobById(jobId);

    if (job.company.userId !== userId) {
      throw { statusCode: 403, message: 'Bu ilanı silme yetkiniz yok.' };
    }

    await prisma.job.delete({ where: { id: jobId } });
    return { message: 'İlan başarıyla silindi.' };
  }
}
