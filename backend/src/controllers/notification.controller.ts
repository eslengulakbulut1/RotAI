import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { NotificationService } from '../services/notification.service';
import { sendSuccess } from '../utils/response.utils';

export class NotificationController {
  static async getMine(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await NotificationService.getForUser(req.user!.userId), 'Bildirimler getirildi.'); }
    catch (error) { next(error); }
  }
  static async markRead(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await NotificationService.markRead(req.user!.userId, req.params.id as string), 'Bildirim okundu.'); }
    catch (error) { next(error); }
  }
  static async markAllRead(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try { return sendSuccess(res, await NotificationService.markAllRead(req.user!.userId), 'Bildirimler okundu.'); }
    catch (error) { next(error); }
  }
}
