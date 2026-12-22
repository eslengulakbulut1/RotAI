import { Router } from 'express';
import authRoutes from './auth.routes';
import profileRoutes from './profile.routes';
import cvRoutes from './cv.routes';
import jobRoutes from './job.routes';
import applicationRoutes from './application.routes';
import favoriteRoutes from './favorite.routes';
import skillRoutes from './skill.routes';
import matchRoutes from './match.routes';
import healthRoutes from './health.routes';
import tailoredCVRoutes from './tailored-cv.routes';
import interviewRoutes from './interview.routes';
import notificationRoutes from './notification.routes';
import companyRoutes from './company.routes';
import jobAgentRoutes from './job-agent.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/cv', cvRoutes);
router.use('/jobs', jobRoutes);
router.use('/applications', applicationRoutes);
router.use('/favorites', favoriteRoutes);
router.use('/skills', skillRoutes);
router.use('/matches', matchRoutes);
router.use('/health', healthRoutes);
router.use('/tailored-cvs', tailoredCVRoutes);
router.use('/interviews', interviewRoutes);
router.use('/notifications', notificationRoutes);
router.use('/companies', companyRoutes);
router.use('/agent', jobAgentRoutes);

export default router;
