import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/response.utils';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  const statusCode = err.statusCode || 500;
  const log = statusCode >= 500 ? console.error : console.warn;
  log(statusCode >= 500 ? '[SERVER_ERROR]' : '[CLIENT_ERROR]', JSON.stringify({
    method: req.method,
    path: req.path,
    statusCode,
    errorName: err.name || 'Error',
    code: err.code
  }));

  const safeProviderMessage = err.expose === true && typeof err.message === 'string' ? err.message : null;
  const message = statusCode >= 500
    ? safeProviderMessage || 'İşlem tamamlanamadı. Lütfen daha sonra tekrar deneyin.'
    : err.message || 'İstek işlenemedi.';

  return sendError(res, message, statusCode, statusCode >= 500 ? null : err.errors || null);
};
