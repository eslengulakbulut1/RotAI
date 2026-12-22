import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { CompanyService } from '../services/company.service';
import { sendError, sendSuccess } from '../utils/response.utils';

export class CompanyController {
  static async uploadMyLogo(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.file) return sendError(res, 'Yüklenecek logo dosyasını seçin.', 400);
      const origin = `${req.protocol}://${req.get('host')}`;
      const logoUrl = `${origin}/uploads/company/${req.file.filename}`;
      const company = await CompanyService.updateMyLogo(req.user!.userId, logoUrl);
      return sendSuccess(res, { logoUrl: company.logo, company }, 'Şirket logosu yüklendi.', 201);
    } catch (error) { return next(error); }
  }
}
