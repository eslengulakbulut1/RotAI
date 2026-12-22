import { Router } from 'express';
import { ProfileController } from '../controllers/profile.controller';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { updateProfileSchema } from '../validators/profile.validator';
import { candidateSkillSchema, educationSchema, experienceSchema, projectSchema } from '../validators/candidate.validator';

const router = Router();

router.get('/', authenticateToken, ProfileController.getProfile);
router.put('/', authenticateToken, validateRequest(updateProfileSchema), ProfileController.updateProfile);
router.post('/generate-cv-summary', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.generateCvSummary);
router.get('/educations', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.getEducations);
router.post('/educations', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(educationSchema), ProfileController.createEducation);
router.put('/educations/:id', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(educationSchema), ProfileController.updateEducation);
router.delete('/educations/:id', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.deleteEducation);
router.get('/experiences', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.getExperiences);
router.post('/experiences', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(experienceSchema), ProfileController.createExperience);
router.put('/experiences/:id', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(experienceSchema), ProfileController.updateExperience);
router.delete('/experiences/:id', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.deleteExperience);
router.get('/projects', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.getProjects);
router.post('/projects', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(projectSchema), ProfileController.createProject);
router.put('/projects/:id', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(projectSchema), ProfileController.updateProject);
router.delete('/projects/:id', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.deleteProject);
router.get('/skills', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.getSkills);
router.post('/skills', authenticateToken, requireRole('JOB_SEEKER'), validateRequest(candidateSkillSchema), ProfileController.addSkill);
router.delete('/skills/:id', authenticateToken, requireRole('JOB_SEEKER'), ProfileController.deleteSkill);

export default router;
