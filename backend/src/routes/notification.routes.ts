import { Router } from 'express';
import { NotificationController } from '../controllers/notification.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();
router.get('/', authenticateToken, NotificationController.getMine);
router.patch('/read-all', authenticateToken, NotificationController.markAllRead);
router.patch('/:id/read', authenticateToken, NotificationController.markRead);
export default router;
