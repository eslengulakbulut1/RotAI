import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { InterviewService } from '../services/interview.service';
import { sendSuccess } from '../utils/response.utils';

export class InterviewController {
  static async createInvite(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.createInvite(req.user!.userId, req.params.id as string, req.body), 'Online mülakat daveti gönderildi.', 201); }
    catch (error) { next(error); }
  }
  static async getEmployerSessions(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.getEmployerSessions(req.user!.userId, req.params.id as string), 'Mülakat oturumları getirildi.'); }
    catch (error) { next(error); }
  }
  static async getMine(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.getMySessions(req.user!.userId), 'Mülakatlar getirildi.'); }
    catch (error) { next(error); }
  }
  static async getCandidateSession(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.getCandidateSession(req.user!.userId, req.params.id as string), 'Mülakat getirildi.'); }
    catch (error) { next(error); }
  }
  static async start(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.start(req.user!.userId, req.params.id as string), 'Mülakat başlatıldı.'); }
    catch (error) { next(error); }
  }
  static async saveResponse(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.saveResponse(req.user!.userId, req.params.id as string, req.params.questionId as string, req.body.answer), 'Yanıt kaydedildi.'); }
    catch (error) { next(error); }
  }
  static async startQuestion(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.startQuestion(req.user!.userId, req.params.id as string, req.params.questionId as string), 'Soru başlatıldı.'); }
    catch (error) { next(error); }
  }
  static async submit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.submit(req.user!.userId, req.params.id as string), 'Mülakat teslim edildi.'); }
    catch (error) { next(error); }
  }
  static async evaluate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await InterviewService.evaluate(req.user!.userId, req.params.id as string, req.body.employerScore, req.body.employerNotes, req.body.questionScores || []), 'Mülakat değerlendirmesi kaydedildi.'); }
    catch (error) { next(error); }
  }
}
