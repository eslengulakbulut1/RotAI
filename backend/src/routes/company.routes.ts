import { Router } from 'express';
import { CompanyController } from '../controllers/company.controller';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';
import { companyLogoUpload } from '../middleware/company-logo-upload.middleware';

const router = Router();
router.post('/my/logo', authenticateToken, requireRole('EMPLOYER'), companyLogoUpload, CompanyController.uploadMyLogo);
export default router;
