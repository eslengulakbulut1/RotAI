import { Router } from 'express';
import { FavoriteController } from '../controllers/favorite.controller';
import { authenticateToken, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/', authenticateToken, requireRole('JOB_SEEKER'), FavoriteController.getFavorites);
router.post('/:jobId', authenticateToken, requireRole('JOB_SEEKER'), FavoriteController.addFavorite);
router.delete('/:jobId', authenticateToken, requireRole('JOB_SEEKER'), FavoriteController.removeFavorite);

export default router;
