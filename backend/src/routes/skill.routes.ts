import { Router } from 'express';
import { SkillController } from '../controllers/skill.controller';

const router = Router();

router.get('/', SkillController.getSkills);

export default router;
