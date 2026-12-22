import { Response, NextFunction } from 'express';
import { FavoriteService } from '../services/favorite.service';
import { sendSuccess } from '../utils/response.utils';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class FavoriteController {
  static async addFavorite(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const jobId = req.params.jobId as string;
      const favorite = await FavoriteService.addFavorite(req.user!.userId, jobId);
      return sendSuccess(res, favorite, 'İlan favorilere eklendi.', 201);
    } catch (error) {
      next(error);
    }
  }

  static async removeFavorite(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const jobId = req.params.jobId as string;
      const result = await FavoriteService.removeFavorite(req.user!.userId, jobId);
      return sendSuccess(res, result, 'İlan favorilerden çıkarıldı.');
    } catch (error) {
      next(error);
    }
  }

  static async getFavorites(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const favorites = await FavoriteService.getFavorites(req.user!.userId);
      return sendSuccess(res, favorites, 'Favori ilanlar getirildi.');
    } catch (error) {
      next(error);
    }
  }
}
