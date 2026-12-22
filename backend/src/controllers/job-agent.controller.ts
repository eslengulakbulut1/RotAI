import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { sendSuccess } from '../utils/response.utils';
import { JobAgentService } from '../services/job-agent.service';
import { InterviewService } from '../services/interview.service';

export class JobAgentController {
  static requireN8nSecret(req: Request, _res: Response, next: NextFunction) {
    try {
      JobAgentService.verifyN8nSecret(req.header('x-n8n-secret'));
      return next();
    } catch (error) {
      return next(error);
    }
  }
  static async cronScan(req: Request, res: Response, next: NextFunction) {
    try {
      JobAgentService.verifyN8nSecret(req.header('x-n8n-secret'));
      return sendSuccess(res, await JobAgentService.runCronScan(), 'Zamanlanmış ilan taraması tamamlandı.');
    } catch (error) {
      return next(error);
    }
  }
  static async n8nNotify(req: Request, res: Response, next: NextFunction) {
    try {
      JobAgentService.verifyN8nSecret(req.header('x-n8n-secret'));
      const result = await JobAgentService.createN8nNotification(req.body);
      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  }
  static async getPreferences(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await JobAgentService.getOrCreatePreferences(req.user!.userId)); } catch (error) { return next(error); }
  }
  static async updatePreferences(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await JobAgentService.updatePreferences(req.user!.userId, req.body), 'Ajan tercihleri kaydedildi.'); } catch (error) { return next(error); }
  }
  static async scan(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await JobAgentService.scanJobsForUser(req.user!.userId), 'İlan taraması tamamlandı.'); } catch (error) { return next(error); }
  }
  static async jobs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { const minScore = req.query.minScore == null ? undefined : Number(req.query.minScore); return sendSuccess(res, await JobAgentService.getJobs(req.user!.userId, { status: typeof req.query.status === 'string' ? req.query.status : undefined, minScore })); } catch (error) { return next(error); }
  }
  static async apply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await JobAgentService.applyToJob(req.user!.userId, req.params.id as string, req.body.generatedCoverLetter), 'Başvuru simülasyonu kaydedildi.'); } catch (error) { return next(error); }
  }
  static async approveApply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await JobAgentService.approveAndApplyToJob(req.user!.userId, req.params.id as string, req.body?.generatedCoverLetter), 'Başvuru takip kaydı oluşturuldu ve n8n akışı tetiklendi.'); } catch (error) { return next(error); }
  }
  static async skip(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await JobAgentService.skipJob(req.user!.userId, req.params.id as string), 'İlan pas geçildi.'); } catch (error) { return next(error); }
  }
  static async interview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.createInterviewFromDiscoveredJob(req.user!.userId, req.params.id as string), 'Teknik mülakat oturumu oluşturuldu.', 201); } catch (error) { return next(error); }
  }
}
