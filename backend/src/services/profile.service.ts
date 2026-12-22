import { prisma } from '../config/prisma';

const normalizeProfileSkill = (value: string) => value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
import { Role } from '@prisma/client';
import { removeLocalCompanyLogo } from '../middleware/company-logo-upload.middleware';

const notFound = () => ({ statusCode: 404, message: 'Profil bilgisi bulunamadı.' });

export class ProfileService {
  static async getProfile(userId: string) {
    const profile = await prisma.profile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            company: true
          }
        }
      }
    });

    if (!profile) {
      throw { statusCode: 404, message: 'Profil bulunamadı.' };
    }

    return profile;
  }

  static async updateProfile(userId: string, data: any, role: Role) {
    const { companyName, companyDescription, companyWebsite, companyLocation, companySector, companyLogo, ...profileData } = data;

    const profile = await prisma.profile.upsert({
      where: { userId },
      update: profileData,
      create: {
        userId,
        firstName: profileData.firstName || 'Kullanıcı',
        lastName: profileData.lastName || '',
        ...profileData
      }
    });

    // If company fields are provided and user is EMPLOYER
    const hasCompanyFields = ['companyName', 'companyDescription', 'companyWebsite', 'companyLocation', 'companySector', 'companyLogo'].some(key => Object.prototype.hasOwnProperty.call(data, key));
    if (hasCompanyFields && role === 'EMPLOYER') {
      const previousCompany = Object.prototype.hasOwnProperty.call(data, 'companyLogo')
        ? await prisma.company.findUnique({ where: { userId }, select: { logo: true } })
        : null;
      await prisma.company.upsert({
        where: { userId },
        update: {
          ...(Object.prototype.hasOwnProperty.call(data, 'companyName') ? { name: companyName } : {}),
          ...(Object.prototype.hasOwnProperty.call(data, 'companyDescription') ? { description: companyDescription } : {}),
          ...(Object.prototype.hasOwnProperty.call(data, 'companyWebsite') ? { website: companyWebsite } : {}),
          ...(Object.prototype.hasOwnProperty.call(data, 'companyLocation') ? { location: companyLocation } : {}),
          ...(Object.prototype.hasOwnProperty.call(data, 'companySector') ? { sector: companySector } : {}),
          ...(Object.prototype.hasOwnProperty.call(data, 'companyLogo') ? { logo: companyLogo } : {})
        },
        create: {
          userId,
          name: companyName || 'Şirketiniz',
          description: companyDescription || '',
          website: companyWebsite || '',
          location: companyLocation || '',
          sector: companySector || null,
          ...(Object.prototype.hasOwnProperty.call(data, 'companyLogo') ? { logo: companyLogo } : {})
        }
      });
      if (previousCompany?.logo && previousCompany.logo !== (companyLogo || null)) await removeLocalCompanyLogo(previousCompany.logo);
    }

    return this.getProfile(userId);
  }

  static async getEducations(userId: string) {
    return prisma.education.findMany({ where: { userId }, orderBy: [{ endDate: 'desc' }, { school: 'asc' }] });
  }

  static async createEducation(userId: string, data: { school: string; department: string; degree: string; period?: string | null }) {
    return prisma.education.create({ data: { ...data, userId, cvId: null } });
  }

  static async updateEducation(userId: string, id: string, data: { school?: string; department?: string; degree?: string; period?: string | null }) {
    const owned = await prisma.education.findFirst({ where: { id, userId } });
    if (!owned) throw notFound();
    return prisma.education.update({ where: { id }, data: { ...data, cvId: null } });
  }

  static async deleteEducation(userId: string, id: string) {
    const result = await prisma.education.deleteMany({ where: { id, userId } });
    if (!result.count) throw notFound();
    return { message: 'Eğitim bilgisi silindi.' };
  }

  static async getExperiences(userId: string) {
    return prisma.experience.findMany({ where: { userId }, orderBy: [{ isCurrent: 'desc' }, { endDate: 'desc' }, { company: 'asc' }] });
  }

  static async createExperience(userId: string, data: { company: string; position: string; description: string; period?: string | null; isCurrent?: boolean }) {
    return prisma.experience.create({ data: { ...data, userId, cvId: null } });
  }

  static async updateExperience(userId: string, id: string, data: { company?: string; position?: string; description?: string; period?: string | null; isCurrent?: boolean }) {
    const owned = await prisma.experience.findFirst({ where: { id, userId } });
    if (!owned) throw notFound();
    return prisma.experience.update({ where: { id }, data: { ...data, cvId: null } });
  }

  static async deleteExperience(userId: string, id: string) {
    const result = await prisma.experience.deleteMany({ where: { id, userId } });
    if (!result.count) throw notFound();
    return { message: 'İş deneyimi silindi.' };
  }

  static async getProjects(userId: string) {
    return prisma.project.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  static async createProject(userId: string, data: { title: string; description?: string | null; technologies: string[]; link?: string | null }) {
    return prisma.project.create({ data: { ...data, userId, cvId: null } });
  }

  static async updateProject(userId: string, id: string, data: { title?: string; description?: string | null; technologies?: string[]; link?: string | null }) {
    const owned = await prisma.project.findFirst({ where: { id, userId } });
    if (!owned) throw notFound();
    return prisma.project.update({ where: { id }, data: { ...data, cvId: null } });
  }

  static async deleteProject(userId: string, id: string) {
    const result = await prisma.project.deleteMany({ where: { id, userId } });
    if (!result.count) throw notFound();
    return { message: 'Proje silindi.' };
  }

  static async getSkills(userId: string) {
    const records = await prisma.cVSkill.findMany({
      where: { cv: { userId } },
      include: { skill: true, cv: { select: { uploadedAt: true } } }
    });
    records.sort((a, b) => b.cv.uploadedAt.getTime() - a.cv.uploadedAt.getTime() || a.skill.name.localeCompare(b.skill.name));
    const seen = new Set<string>();
    return records.filter(record => {
      const normalized = normalizeProfileSkill(record.skill.standardizedName || record.skill.name);
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }

  static async addSkill(userId: string, name: string, level?: string) {
    const cv = await prisma.cV.findFirst({ where: { userId }, orderBy: { uploadedAt: 'desc' }, select: { id: true } });
    if (!cv) throw { statusCode: 409, message: 'Yetenek eklemek için önce bir CV yükleyin.' };
    const skillName = name.trim();
    const normalizedName = normalizeProfileSkill(skillName);
    if (!normalizedName) throw { statusCode: 400, message: 'Yetenek adı boş olamaz.' };
    const knownSkills = await prisma.skill.findMany();
    const skill = knownSkills.find(item => normalizeProfileSkill(item.name) === normalizedName || normalizeProfileSkill(item.standardizedName || '') === normalizedName)
      || await prisma.skill.upsert({ where: { name: skillName }, update: {}, create: { name: skillName, standardizedName: skillName, category: 'General' } });
    return prisma.cVSkill.upsert({
      where: { cvId_skillId: { cvId: cv.id, skillId: skill.id } },
      update: { level: level || 'Belirtilmemiş' },
      create: { cvId: cv.id, skillId: skill.id, level: level || 'Belirtilmemiş', source: 'USER_ADDED' },
      include: { skill: true }
    });
  }

  static async deleteSkill(userId: string, cvSkillId: string) {
    const result = await prisma.cVSkill.deleteMany({ where: { id: cvSkillId, cv: { userId } } });
    if (!result.count) throw notFound();
    return { message: 'Yetenek kaldırıldı.' };
  }
}
