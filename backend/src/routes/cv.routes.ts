import { Router } from 'express';
import { CvController } from '../controllers/cv.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { uploadCvMiddleware } from '../middleware/upload.middleware';

const router = Router();

// Retrieve all user CVs
router.get('/', authenticateToken, CvController.getCvs);

// Retrieve latest user CV with analysis
router.get('/latest', authenticateToken, CvController.getLatestCv);

// Upload new PDF CV and perform real AI analysis
router.post('/upload', authenticateToken, uploadCvMiddleware.single('file'), CvController.uploadCv);
router.delete('/:id', authenticateToken, CvController.deleteFailedCv);

// Retrieve specific CV details (user-scoped)
router.get('/:id', authenticateToken, CvController.getCvById);

// Retrieve specific CV AI analysis (user-scoped)
router.get('/:id/analysis', authenticateToken, CvController.getCvAnalysis);

// Explicit re-analyze CV (user-scoped)
router.post('/:id/reanalyze', authenticateToken, CvController.reanalyzeCv);

export default router;
