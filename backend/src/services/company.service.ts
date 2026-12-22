import { prisma } from '../config/prisma';
import { removeLocalCompanyLogo } from '../middleware/company-logo-upload.middleware';

export class CompanyService {
  static updateMyLogo(userId: string, logoUrl: string) {
    return prisma.company.upsert({
      where: { userId },
      update: { logo: logoUrl },
      create: { userId, name: 'Şirketiniz', logo: logoUrl }
    }).then(async company => { if (company.logo !== logoUrl) await removeLocalCompanyLogo(company.logo); return company; });
  }
}
