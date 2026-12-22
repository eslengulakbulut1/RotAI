import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { Request, Response, NextFunction } from 'express';

export const companyLogoUploadDir = path.resolve(__dirname, '../../uploads/company');
fs.mkdirSync(companyLogoUploadDir, { recursive: true });

export const removeLocalCompanyLogo = async (logoUrl?: string | null) => {
  if (!logoUrl) return;
  let pathname: string;
  try { pathname = new URL(logoUrl, 'http://localhost').pathname; } catch { return; }
  const prefix = '/uploads/company/';
  if (!pathname.startsWith(prefix)) return;
  const filename = path.basename(decodeURIComponent(pathname.slice(prefix.length)));
  if (!filename || filename !== pathname.slice(prefix.length) || !/^company_[\w-]+\.(png|jpe?g|webp)$/i.test(filename)) return;
  const target = path.resolve(companyLogoUploadDir, filename);
  if (path.dirname(target) !== companyLogoUploadDir) return;
  try { await fs.promises.unlink(target); } catch (error: any) { if (error?.code !== 'ENOENT') throw error; }
};

const mimeByExtension: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, companyLogoUploadDir),
  filename: (_req, file, callback) => callback(null, `company_${randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
});

const uploader = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!mimeByExtension[extension] || mimeByExtension[extension] !== file.mimetype) {
      callback(new Error('Logo için PNG, JPG veya WEBP dosyası seçin.'));
      return;
    }
    callback(null, true);
  }
});

export const companyLogoUpload = (req: Request, res: Response, next: NextFunction) => {
  uploader.single('file')(req, res, error => {
    if (!error) { next(); return; }
    if (error instanceof multer.MulterError) {
      next({ statusCode: error.code === 'LIMIT_FILE_SIZE' ? 413 : 400, message: error.code === 'LIMIT_FILE_SIZE' ? 'Logo dosyası 2 MB sınırını aşamaz.' : 'Logo yükleme isteği geçersiz.' });
      return;
    }
    next({ statusCode: 400, message: error.message || 'Logo dosyası geçersiz.' });
  });
};
