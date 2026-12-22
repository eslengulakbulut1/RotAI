import { prisma } from '../config/prisma';

export class SkillService {
  static async getAllSkills() {
    return prisma.skill.findMany({
      orderBy: { name: 'asc' }
    });
  }
}
