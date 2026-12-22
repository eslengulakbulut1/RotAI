import { Response, NextFunction } from 'express';
import { CvService } from '../services/cv.service';
import { sendSuccess, sendError } from '../utils/response.utils';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class CvController {
  static async getCvs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const cvs = await CvService.getCvByUserId(req.user!.userId);
      return sendSuccess(res, cvs, 'CV listesi getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async getLatestCv(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const cv = await CvService.getLatestCvByUserId(req.user!.userId);
      if (!cv) {
        return sendSuccess(res, null, 'Kayıtlı CV bulunamadı.');
      }
      return sendSuccess(res, cv, 'Son CV analizi getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async getCvById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const cv = await CvService.getCvById(id, req.user!.userId);
      return sendSuccess(res, cv, 'CV detayları getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async deleteFailedCv(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await CvService.deleteFailedCv(req.user!.userId, req.params.id as string);
      return sendSuccess(res, result, result.message);
    } catch (error) { next(error); }
  }

  static async uploadCv(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.file) {
        return sendError(res, 'Lütfen geçerli bir PDF dosyası seçin.', 400);
      }

      const analyzedCv = await CvService.uploadAndAnalyzeCv(req.user!.userId, req.file);
      return sendSuccess(res, analyzedCv, 'CV başarıyla yüklendi ve gerçek AI analizi tamamlandı.', 201);
    } catch (error) {
      next(error);
    }
  }

  static async reanalyzeCv(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const reanalyzed = await CvService.reanalyzeCv(id, req.user!.userId);
      return sendSuccess(res, reanalyzed, 'CV yeniden analiz edildi.');
    } catch (error) {
      next(error);
    }
  }

  static async getCvAnalysis(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const analysis = await CvService.getCvAnalysis(id, req.user!.userId);
      return sendSuccess(res, analysis, 'CV AI analizi getirildi.');
    } catch (error) {
      next(error);
    }
  }
}
