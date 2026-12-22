import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { generateToken } from '../utils/jwt.utils';
import { Role } from '@prisma/client';

export class AuthService {
  static async register(data: {
    email: string;
    password: string;
    role: Role;
    firstName: string;
    lastName: string;
    title?: string;
    experienceLevel?: string;
    companyName?: string;
  }) {
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email.trim().toLowerCase() }
    });

    if (existingUser) {
      throw { statusCode: 400, message: 'Bu e-posta adresi zaten kullanılmaktadır.' };
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        email: data.email.trim().toLowerCase(),
        passwordHash,
        role: data.role,
        profile: {
          create: {
            firstName: data.firstName,
            lastName: data.lastName,
            title: data.title || (data.role === 'JOB_SEEKER' ? 'Yazılım Geliştirici' : 'İK Yöneticisi')
          }
        },
        ...(data.role === 'EMPLOYER' && data.companyName
          ? {
              company: {
                create: {
                  name: data.companyName,
                  description: 'Şirket açıklaması girilmemiş.'
                }
              }
            }
          : {})
      },
      include: {
        profile: true,
        company: true
      }
    });

    const token = generateToken({ userId: user.id, role: user.role });

    const { passwordHash: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      token
    };
  }

  static async login(email: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: {
        profile: true,
        company: true
      }
    });

    if (!user) {
      throw { statusCode: 401, message: 'E-posta veya şifre hatalı.' };
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw { statusCode: 401, message: 'E-posta veya şifre hatalı.' };
    }

    const token = generateToken({ userId: user.id, role: user.role });

    const { passwordHash: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      token
    };
  }

  static async loginDemo(role: 'seeker' | 'employer') {
    if (process.env.NODE_ENV === 'production' || process.env.ENABLE_DEMO_AUTH !== 'true') {
      throw { statusCode: 404, message: 'Demo girişi kullanılamıyor.' };
    }
    const email = role === 'employer' ? 'selen.yilmaz@trendyol-tech.com' : 'caner.ozturk@example.com';
    // The demo password is kept on the development backend and is never sent to the browser.
    return this.login(email, 'password123');
  }

  static async getUserProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        company: true,
        cvs: {
          take: 1,
          orderBy: { uploadedAt: 'desc' },
          include: {
            cvSkills: { include: { skill: true } },
            aiAnalyses: { take: 1, orderBy: { createdAt: 'desc' } }
          }
        },
        educations: true,
        experiences: true
      }
    });

    if (!user) {
      throw { statusCode: 404, message: 'Kullanıcı bulunamadı.' };
    }

    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}
