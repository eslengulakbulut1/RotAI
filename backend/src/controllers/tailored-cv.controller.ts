import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { TailoredCVService } from '../services/tailored-cv.service';
import { sendSuccess } from '../utils/response.utils';

export class TailoredCVController {
  static async createTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (req.body.jobId) {
        const result = await TailoredCVService.generateJobTailoredCV(req.user!.userId, req.body.jobId, req.body.sourceCVId);
        return sendSuccess(res, result, 'Gemini destekli ilana özel CV taslağı oluşturuldu.', 201);
      }
      const result = await TailoredCVService.createTemplateDraft(req.user!.userId, req.body.sourceCVId);
      return sendSuccess(res, result, 'Genel CV taslağı oluşturuldu.', 201);
    } catch (error) { next(error); }
  }
  static async generateGeneral(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await TailoredCVService.generateGeneralOptimizedCV(req.user!.userId, req.body.sourceCVId);
      return sendSuccess(res, result, 'Genel optimize CV oluşturuldu.', 201);
    } catch (error) { next(error); }
  }

  static async generateForJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await TailoredCVService.generateJobTailoredCV(req.user!.userId, req.params.jobId as string, req.body.sourceCVId);
      return sendSuccess(res, result, 'İlana özel CV oluşturuldu.', 201);
    } catch (error) { next(error); }
  }

  static async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await TailoredCVService.getGeneratedCVs(req.user!.userId), 'CV sürümleri getirildi.'); }
    catch (error) { next(error); }
  }

  static async getById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await TailoredCVService.getGeneratedCVById(req.user!.userId, req.params.id as string), 'CV sürümü getirildi.'); }
    catch (error) { next(error); }
  }

  static async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await TailoredCVService.updateGeneratedCV(req.user!.userId, req.params.id as string, req.body), 'CV taslağı güncellendi.'); }
    catch (error) { next(error); }
  }

  static async approve(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await TailoredCVService.approveGeneratedCV(req.user!.userId, req.params.id as string), 'CV onaylandı.'); }
    catch (error) { next(error); }
  }

  static async archive(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await TailoredCVService.archiveGeneratedCV(req.user!.userId, req.params.id as string), 'CV arşivlendi.'); }
    catch (error) { next(error); }
  }
}
