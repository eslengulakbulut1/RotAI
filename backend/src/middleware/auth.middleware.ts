import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt.utils';
import { sendError } from '../utils/response.utils';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

export const authenticateToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return sendError(res, 'Yetkisiz erişim. Lütfen giriş yapın (Token bulunamadı).', 401);
  }

  try {
    const decoded = verifyToken(token);
    const user = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { id: true, role: true } });
    if (!user || user.role !== decoded.role) {
      return sendError(res, 'Geçersiz veya süresi dolmuş token.', 401);
    }
    decoded.role = user.role;
    req.user = decoded;
    next();
  } catch (error) {
    return sendError(res, 'Geçersiz veya süresi dolmuş token.', 401);
  }
};

export const optionalAuthenticateToken = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  if (!token) return next();
  try {
    const decoded = verifyToken(token);
    const user = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { id: true, role: true } });
    if (user && user.role === decoded.role) {
      decoded.role = user.role;
      req.user = decoded;
    }
  } catch {
    // Public routes proceed unauthenticated when token is invalid/expired.
  }
  return next();
};

export const requireRole = (...roles: Role[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendError(res, 'Yetkisiz erişim.', 401);
    }

    if (!roles.includes(req.user.role)) {
      return sendError(res, 'Bu işlem için yetkiniz bulunmamaktadır.', 403);
    }

    next();
  };
};
