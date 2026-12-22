import { Router } from 'express';
import { InterviewController } from '../controllers/interview.controller';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { evaluateInterviewSchema, saveInterviewResponseSchema } from '../validators/interview.validator';

const router = Router();
router.get('/my', authenticateToken, requireRole('JOB_SEEKER'), InterviewController.getMine);
router.get('/:id', authenticateToken, requireRole('JOB_SEEKER'), InterviewController.getCandidateSession);
router.post('/:id/start', authenticateToken, requireRole('JOB_SEEKER'), InterviewController.start);
router.post('/:id/questions/:questionId/start', authenticateToken, requireRole('JOB_SEEKER'), InterviewController.startQuestion);
router.put('/:id/responses/:questionId', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(saveInterviewResponseSchema), InterviewController.saveResponse);
router.post('/:id/submit', authenticateToken, requireRole('JOB_SEEKER'), InterviewController.submit);
router.patch('/:id/evaluation', authenticateToken, requireRole('EMPLOYER'), validateRequest(evaluateInterviewSchema), InterviewController.evaluate);
export default router;
