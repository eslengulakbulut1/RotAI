import { Router } from 'express';
import { JobController } from '../controllers/job.controller';
import { authenticateToken, optionalAuthenticateToken, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { createJobSchema, updateJobSchema } from '../validators/job.validator';
import { ScreeningController } from '../controllers/screening.controller';
import { screeningSettingsSchema } from '../validators/screening.validator';

const router = Router();

router.get('/:jobId/screening-settings', authenticateToken, requireRole('EMPLOYER'), ScreeningController.getSettings);
router.put('/:jobId/screening-settings', authenticateToken, requireRole('EMPLOYER'), validateRequest(screeningSettingsSchema), ScreeningController.updateSettings);
router.post('/:jobId/screening/preview', authenticateToken, requireRole('EMPLOYER'), ScreeningController.createPreview);
router.get('/:jobId/screening/candidates', authenticateToken, requireRole('EMPLOYER'), ScreeningController.getCandidates);

router.get('/', optionalAuthenticateToken, JobController.getJobs);
router.get('/mine', authenticateToken, requireRole('EMPLOYER'), JobController.getMyJobs);
router.get('/:id', JobController.getJobById);
router.post('/', authenticateToken, requireRole('EMPLOYER'), validateRequest(createJobSchema), JobController.createJob);
router.put('/:id', authenticateToken, requireRole('EMPLOYER'), validateRequest(updateJobSchema), JobController.updateJob);
router.delete('/:id', authenticateToken, requireRole('EMPLOYER'), JobController.deleteJob);

export default router;
