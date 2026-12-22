import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { sendSuccess } from '../utils/response.utils';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.register(req.body);
      return sendSuccess(res, result, 'Kayıt başarıyla oluşturuldu.', 201);
    } catch (error) {
      next(error);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body;
      const result = await AuthService.login(email, password);
      return sendSuccess(res, result, 'Giriş başarılı.');
    } catch (error) {
      next(error);
    }
  }

  static async demoLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const role = req.params.role;
      if (role !== 'seeker' && role !== 'employer') {
        return res.status(404).json({ success: false, message: 'Demo girişi kullanılamıyor.' });
      }
      const result = await AuthService.loginDemo(role);
      return sendSuccess(res, result, 'Demo girişi başarılı.');
    } catch (error) {
      next(error);
    }
  }

  static async me(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const user = await AuthService.getUserProfile(userId);
      return sendSuccess(res, user, 'Kullanıcı bilgileri getirildi.');
    } catch (error) {
      next(error);
    }
  }
}
