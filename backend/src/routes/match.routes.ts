import { Router } from 'express';
import { MatchController } from '../controllers/match.controller';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/employer/jobs/:jobId/candidates', authenticateToken, requireRole('EMPLOYER'), MatchController.getEmployerJobCandidates);

router.get('/', authenticateToken, MatchController.getMatches);
router.post('/:jobId/analyze', authenticateToken, requireRole('JOB_SEEKER'), MatchController.analyzeMatch);
router.get('/:jobId', authenticateToken, MatchController.getMatchForJob);

export default router;
