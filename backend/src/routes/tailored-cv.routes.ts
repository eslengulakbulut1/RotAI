import { Router } from 'express';
import { TailoredCVController } from '../controllers/tailored-cv.controller';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';
import { createTemplateCVSchema, generateGeneralCVSchema, generateJobTailoredCVSchema, tailoredCVIdSchema, updateTailoredCVSchema } from '../validators/tailored-cv.validator';

const router = Router();
router.use(authenticateToken, requireRole('JOB_SEEKER'));

router.post('/optimize', validateRequest(generateGeneralCVSchema), TailoredCVController.generateGeneral);
router.post('/job/:jobId', validateRequest(generateJobTailoredCVSchema), TailoredCVController.generateForJob);
router.post('/template', validateRequest(createTemplateCVSchema), TailoredCVController.createTemplate);
router.get('/', TailoredCVController.list);
router.get('/:id', validateRequest(tailoredCVIdSchema), TailoredCVController.getById);
router.patch('/:id', validateRequest(updateTailoredCVSchema), TailoredCVController.update);
router.post('/:id/approve', validateRequest(tailoredCVIdSchema), TailoredCVController.approve);
router.post('/:id/archive', validateRequest(tailoredCVIdSchema), TailoredCVController.archive);

export default router;
