import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    email: z.string().email('Geçerli bir e-posta adresi girin.'),
    password: z.string().min(6, 'Şifre en az 6 karakter olmalıdır.'),
    role: z.enum(['JOB_SEEKER', 'EMPLOYER']),
    firstName: z.string().min(1, 'Ad zorunludur.'),
    lastName: z.string().min(1, 'Soyad zorunludur.'),
    title: z.string().optional(),
    experienceLevel: z.string().optional(),
    companyName: z.string().optional()
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Geçerli bir e-posta adresi girin.'),
    password: z.string().min(1, 'Şifre zorunludur.')
  })
});
