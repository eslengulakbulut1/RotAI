import { Router } from 'express';
import { ApplicationController } from '../controllers/application.controller';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { createApplicationSchema, updateApplicationStatusSchema } from '../validators/application.validator';
import { InterviewController } from '../controllers/interview.controller';
import { createInterviewSchema } from '../validators/interview.validator';

const router = Router();

router.post('/', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(createApplicationSchema), ApplicationController.createApplication);
router.get('/', authenticateToken, ApplicationController.getApplications);
router.get('/:id', authenticateToken, ApplicationController.getApplicationById);
router.put('/:id/status', authenticateToken, requireRole('EMPLOYER'), validateRequest(updateApplicationStatusSchema), ApplicationController.updateStatus);
router.post('/:id/interviews', authenticateToken, requireRole('EMPLOYER'), validateRequest(createInterviewSchema), InterviewController.createInvite);
router.get('/:id/interviews', authenticateToken, requireRole('EMPLOYER'), InterviewController.getEmployerSessions);

export default router;
