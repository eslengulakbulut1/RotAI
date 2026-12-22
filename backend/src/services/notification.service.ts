import { prisma } from '../config/prisma';

export class NotificationService {
  static async getForUser(userId: string) {
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.notification.count({ where: { userId, isRead: false } })
    ]);
    return { items, unreadCount };
  }

  static async markRead(userId: string, notificationId: string) {
    const result = await prisma.notification.updateMany({ where: { id: notificationId, userId }, data: { isRead: true } });
    if (!result.count) throw { statusCode: 404, message: 'Bildirim bulunamadı.' };
    return { id: notificationId, isRead: true };
  }

  static async markAllRead(userId: string) {
    const result = await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });
    return { updatedCount: result.count };
  }
}
