import { Request, Response, NextFunction } from 'express';
import { JobService } from '../services/job.service';
import { sendSuccess } from '../utils/response.utils';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class JobController {
  static async getMyJobs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const jobs = await JobService.getJobsForEmployer(req.user!.userId);
      return sendSuccess(res, jobs, 'Şirket ilanları getirildi.');
    } catch (error) { next(error); }
  }
  static async getJobs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { search, location, workType, status } = req.query;
      const jobs = await JobService.getAllJobs({
        search: search as string,
        location: location as string,
        workType: workType as string,
        status: status as string,
        seekerUserId: req.user?.role === 'JOB_SEEKER' ? req.user.userId : undefined
      });
      return sendSuccess(res, jobs, 'İş ilanları getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async getJobById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const job = await JobService.getJobById(id);
      return sendSuccess(res, job, 'İş ilanı detayı getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async createJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const newJob = await JobService.createJob(req.user!.userId, req.body);
      return sendSuccess(res, newJob, 'İş ilanı başarıyla oluşturuldu.', 201);
    } catch (error) {
      next(error);
    }
  }

  static async updateJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const updatedJob = await JobService.updateJob(req.user!.userId, id, req.body);
      return sendSuccess(res, updatedJob, 'İş ilanı başarıyla güncellendi.');
    } catch (error) {
      next(error);
    }
  }

  static async deleteJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const result = await JobService.deleteJob(req.user!.userId, id);
      return sendSuccess(res, result, 'İş ilanı silindi.');
    } catch (error) {
      next(error);
    }
  }
}
