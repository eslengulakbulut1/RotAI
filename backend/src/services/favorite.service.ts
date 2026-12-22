import { prisma } from '../config/prisma';

export class FavoriteService {
  static async addFavorite(userId: string, jobId: string) {
    const favorite = await prisma.favorite.upsert({
      where: {
        userId_jobId: { userId, jobId }
      },
      create: { userId, jobId },
      update: {},
      include: {
        job: { include: { company: true } }
      }
    });

    return favorite;
  }

  static async removeFavorite(userId: string, jobId: string) {
    await prisma.favorite.deleteMany({
      where: { userId, jobId }
    });

    return { message: 'Favorilerden çıkarıldı.' };
  }

  static async getFavorites(userId: string) {
    const favorites = await prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        job: { include: { company: true, jobSkills: { include: { skill: true } } } }
      }
    });

    return favorites;
  }
}
