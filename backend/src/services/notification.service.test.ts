import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../config/prisma';
import { NotificationService } from './notification.service';

function replace(target: any, key: string, value: any) {
  const original = target[key];
  target[key] = value;
  return () => { target[key] = original; };
}

test('bildirim listesi kullanıcıya göre filtrelenir ve okunmamış sayısı döner', async () => {
  let listQuery: any;
  let countQuery: any;
  const restoreList = replace(prisma.notification as any, 'findMany', async (args: any) => { listQuery = args; return [{ id: 'n1' }]; });
  const restoreCount = replace(prisma.notification as any, 'count', async (args: any) => { countQuery = args; return 1; });
  try {
    const result = await NotificationService.getForUser('candidate-1');
    assert.equal(listQuery.where.userId, 'candidate-1');
    assert.equal(listQuery.take, 50);
    assert.deepEqual(countQuery.where, { userId: 'candidate-1', isRead: false });
    assert.equal(result.unreadCount, 1);
  } finally { restoreList(); restoreCount(); }
});

test('kullanıcı başka kullanıcının bildirimini okuyamaz', async () => {
  let query: any;
  const restore = replace(prisma.notification as any, 'updateMany', async (args: any) => { query = args; return { count: 0 }; });
  try {
    await assert.rejects(NotificationService.markRead('candidate-1', 'other-user-notification'), (error: any) => error.statusCode === 404);
    assert.deepEqual(query.where, { id: 'other-user-notification', userId: 'candidate-1' });
  } finally { restore(); }
});

test('tümünü okundu işlemi yalnızca kullanıcının okunmamış bildirimlerini günceller', async () => {
  let query: any;
  const restore = replace(prisma.notification as any, 'updateMany', async (args: any) => { query = args; return { count: 3 }; });
  try {
    const result = await NotificationService.markAllRead('candidate-1');
    assert.deepEqual(query.where, { userId: 'candidate-1', isRead: false });
    assert.deepEqual(result, { updatedCount: 3 });
  } finally { restore(); }
});
