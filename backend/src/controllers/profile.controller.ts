import { Response, NextFunction } from 'express';
import { ProfileService } from '../services/profile.service';
import { sendSuccess } from '../utils/response.utils';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { CvService } from '../services/cv.service';

export class ProfileController {
  private static async respond(res: Response, next: NextFunction, action: () => Promise<unknown>, message: string, status = 200) {
    try {
      return sendSuccess(res, await action(), message, status);
    } catch (error) {
      return next(error);
    }
  }

  static async getProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const profile = await ProfileService.getProfile(req.user!.userId);
      return sendSuccess(res, profile, 'Profil bilgileri getirildi.');
    } catch (error) {
      next(error);
    }
  }

  static async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const updatedProfile = await ProfileService.updateProfile(req.user!.userId, req.body, req.user!.role);
      return sendSuccess(res, updatedProfile, 'Profil başarıyla güncellendi.');
    } catch (error) {
      next(error);
    }
  }

  static generateCvSummary = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => CvService.generateLatestCvSummary(req.user!.userId), 'CV özeti oluşturuldu.');

  static getEducations = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.getEducations(req.user!.userId), 'Eğitim bilgileri getirildi.');
  static createEducation = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.createEducation(req.user!.userId, req.body), 'Eğitim bilgisi eklendi.', 201);
  static updateEducation = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.updateEducation(req.user!.userId, req.params.id as string, req.body), 'Eğitim bilgisi güncellendi.');
  static deleteEducation = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.deleteEducation(req.user!.userId, req.params.id as string), 'Eğitim bilgisi silindi.');

  static getExperiences = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.getExperiences(req.user!.userId), 'İş deneyimleri getirildi.');
  static createExperience = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.createExperience(req.user!.userId, req.body), 'İş deneyimi eklendi.', 201);
  static updateExperience = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.updateExperience(req.user!.userId, req.params.id as string, req.body), 'İş deneyimi güncellendi.');
  static deleteExperience = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.deleteExperience(req.user!.userId, req.params.id as string), 'İş deneyimi silindi.');

  static getProjects = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.getProjects(req.user!.userId), 'Projeler getirildi.');
  static createProject = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.createProject(req.user!.userId, req.body), 'Proje eklendi.', 201);
  static updateProject = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.updateProject(req.user!.userId, req.params.id as string, req.body), 'Proje güncellendi.');
  static deleteProject = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.deleteProject(req.user!.userId, req.params.id as string), 'Proje silindi.');

  static getSkills = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.getSkills(req.user!.userId), 'Yetenekler getirildi.');
  static addSkill = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.addSkill(req.user!.userId, req.body.name, req.body.level), 'Yetenek eklendi.', 201);
  static deleteSkill = (req: AuthenticatedRequest, res: Response, next: NextFunction) => ProfileController.respond(res, next, () => ProfileService.deleteSkill(req.user!.userId, req.params.id as string), 'Yetenek kaldırıldı.');
}
