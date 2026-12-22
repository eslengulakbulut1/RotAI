import { Response, NextFunction } from 'express';
import { ApplicationService } from '../services/application.service';
import { sendSuccess } from '../utils/response.utils';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class ApplicationController {
  static async createApplication(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { jobId, coverNote } = req.body;
      const application = await ApplicationService.createApplication(req.user!.userId, jobId, coverNote);
      return sendSuccess(res, application, 'İş başvurusu başarıyla alındı.', 201);
    } catch (error) {
      next(error);
    }
  }

  static async getApplications(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const applications = await ApplicationService.getApplicationsForUser(req.user!.userId, req.user!.role);
      return sendSuccess(res, applications, 'Başvurular getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async getApplicationById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const application = await ApplicationService.getApplicationById(id, req.user!.userId, req.user!.role);
      return sendSuccess(res, application, 'Başvuru detayı getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async updateStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const { status } = req.body;
      const updatedApp = await ApplicationService.updateApplicationStatus(id, status, req.user!.userId);
      return sendSuccess(res, updatedApp, 'Başvuru durumu güncellendi.');
    } catch (error) {
      next(error);
    }
  }
}
