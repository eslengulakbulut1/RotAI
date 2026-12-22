import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const requireJwtSecret = (secret: string | undefined): string => {
  if (!secret || secret.trim().length === 0) {
    throw new Error('JWT_SECRET is required. Configure it in the backend environment before starting the server.');
  }
  return secret;
};

const jwtSecret = requireJwtSecret(process.env.JWT_SECRET);
const parsedVlmTimeout = Number(process.env.CUSTOM_VLM_TIMEOUT_MS);
const customVlmUrl = (process.env.CUSTOM_VLM_URL || '').trim();
const colabApiUrl = (process.env.COLAB_API_URL || '').trim() || customVlmUrl;

export const env = {
  PORT: process.env.PORT || '5000',
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL || '',
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  AI_PROVIDER: (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase(),
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  CUSTOM_VLM_URL: customVlmUrl,
  COLAB_API_URL: colabApiUrl,
  SCRAPER_SERVICE_URL: (process.env.SCRAPER_SERVICE_URL || '').trim(),
  N8N_WEBHOOK_SECRET: (process.env.N8N_WEBHOOK_SECRET || '').trim(),
  N8N_AUTO_APPLY_WEBHOOK_URL: (process.env.N8N_AUTO_APPLY_WEBHOOK_URL || '').trim(),
  CUSTOM_VLM_TIMEOUT_MS: Number.isFinite(parsedVlmTimeout) && parsedVlmTimeout > 0 ? parsedVlmTimeout : 180_000,
  GEMINI_MODEL: process.env.GEMINI_MODEL || process.env.AI_MODEL || 'gemini-3.8-flash',
  AI_MODEL: process.env.GEMINI_MODEL || process.env.AI_MODEL || 'gemini-3.8-flash'
};

