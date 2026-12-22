import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendSuccess, sendError } from '../utils/response.utils';

export class HealthController {
  static async check(req: Request, res: Response) {
    try {
      // Check database connection status
      await prisma.$queryRaw`SELECT 1`;
      return sendSuccess(
        res,
        {
          status: 'UP',
          database: 'CONNECTED',
          timestamp: new Date().toISOString()
        },
        'Kariyerium API is running'
      );
    } catch (error) {
      return sendError(
        res,
        'Kariyerium API running with database connection issues',
        500,
        { status: 'DOWN', database: 'DISCONNECTED' }
      );
    }
  }
}
