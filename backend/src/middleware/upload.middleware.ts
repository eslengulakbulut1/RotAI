import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';

// Secure upload directory outside public assets
const uploadDir = path.resolve(__dirname, '../../uploads/cv');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Storage configuration with secure random filename
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `cv_${Date.now()}_${Math.random().toString(36).substring(2, 9)}${ext}`;
    cb(null, safeName);
  }
});

// File filter: strict PDF check
const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  if (ext !== '.pdf' || mime !== 'application/pdf') {
    return cb(new Error('Yalnızca PDF formatındaki CV dosyaları kabul edilmektedir.'));
  }

  cb(null, true);
};

// 10MB maximum file size
export const uploadCvMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  }
});
