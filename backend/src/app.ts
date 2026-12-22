import express, { Application } from 'express';
import cors from 'cors';
import routes from './routes';
import { errorHandler } from './middleware/error.middleware';
import { env } from './config/env';
import path from 'path';

export const createApp = (): Application => {
  const app = express();

  // Middleware
  app.use(cors({
    origin: (origin, callback) => {
      // Local development often uses a different port or loopback hostname
      // (for example the in-app preview). Keep those origins local-only.
      const isLocalDevelopmentOrigin = env.NODE_ENV === 'development'
        && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
      if (!origin || origin === env.FRONTEND_URL || isLocalDevelopmentOrigin) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin is not allowed by CORS'));
    },
    credentials: true
  }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads/company', express.static(path.resolve(__dirname, '../uploads/company'), { fallthrough: false, maxAge: '7d' }));

  // API Routes
  app.use('/api', routes);

  // Global Error Handler
  app.use(errorHandler);

  return app;
};
