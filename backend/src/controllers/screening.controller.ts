import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { sendSuccess } from '../utils/response.utils';
import { ScreeningService } from '../services/screening.service';

export class ScreeningController {
  static async getSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await ScreeningService.getSettings(req.user!.userId, req.params.jobId as string);
      return sendSuccess(res, result, 'Ön eleme ayarları getirildi.');
    } catch (error) { next(error); }
  }

  static async updateSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await ScreeningService.updateSettings(req.user!.userId, req.params.jobId as string, req.body);
      return sendSuccess(res, result, 'Ön eleme ayarları güncellendi.');
    } catch (error) { next(error); }
  }

  static async createPreview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await ScreeningService.createPreview(req.user!.userId, req.params.jobId as string);
      return sendSuccess(res, result, 'Ön eleme önerileri hesaplandı; başvuru durumları değiştirilmedi.');
    } catch (error) { next(error); }
  }

  static async getCandidates(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await ScreeningService.getCurrentCandidates(req.user!.userId, req.params.jobId as string);
      return sendSuccess(res, result, 'Güncel ön eleme adayları getirildi.');
    } catch (error) { next(error); }
  }
}
