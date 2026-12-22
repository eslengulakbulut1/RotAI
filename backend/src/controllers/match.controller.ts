import { Response, NextFunction } from 'express';
import { MatchService } from '../services/match.service';
import { sendSuccess } from '../utils/response.utils';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class MatchController {
  static async getEmployerJobCandidates(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const candidates = await MatchService.getEmployerJobCandidates(req.user!.userId, req.params.jobId as string);
      return sendSuccess(res, candidates, 'İlan başvuru sahipleri ve eşleşme analizleri getirildi.');
    } catch (error) { next(error); }
  }
  static async getMatches(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const matches = await MatchService.getMatchesForUser(req.user!.userId);
      return sendSuccess(res, matches, 'Eşleşme sonuçları getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async getMatchForJob(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const jobId = req.params.jobId as string;
      const match = await MatchService.getMatchForJob(req.user!.userId, jobId);
      return sendSuccess(res, match, 'İlan eşleşme analizi getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async analyzeMatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const match = await MatchService.analyzeMatch(req.user!.userId, req.params.jobId as string);
      return sendSuccess(res, match, 'İş ilanı uyum analizi tamamlandı.');
    } catch (error) {
      next(error);
    }
  }
}
