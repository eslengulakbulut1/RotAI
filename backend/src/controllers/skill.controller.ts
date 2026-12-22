import { Request, Response, NextFunction } from 'express';
import { SkillService } from '../services/skill.service';
import { sendSuccess } from '../utils/response.utils';

export class SkillController {
  static async getSkills(req: Request, res: Response, next: NextFunction) {
    try {
      const skills = await SkillService.getAllSkills();
      return sendSuccess(res, skills, 'Beceriler getirildi.');
    } catch (error) {
      next(error);
    }
  }
}
