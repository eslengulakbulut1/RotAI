import { PrismaClient, Role, WorkType, EmploymentType, ApplicationStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Kariyerium Database Seeding...');

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed production ortamında çalıştırılamaz.');
  }

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Skills (15 Skills)
  const skillsData = [
    { name: 'React', category: 'Frontend' },
    { name: 'TypeScript', category: 'Language' },
    { name: 'Next.js', category: 'Frontend' },
    { name: 'Node.js', category: 'Backend' },
    { name: 'Go', category: 'Backend' },
    { name: 'Python', category: 'Language' },
    { name: 'SQL', category: 'Database' },
    { name: 'Docker', category: 'DevOps' },
    { name: 'AWS', category: 'Cloud' },
    { name: 'Kubernetes', category: 'DevOps' },
    { name: 'System Design', category: 'Architecture' },
    { name: 'Figma', category: 'Design' },
    { name: 'GraphQL', category: 'API' },
    { name: 'Jest', category: 'Testing' },
    { name: 'MongoDB', category: 'Database' }
  ];

  const createdSkills: Record<string, string> = {};
  for (const s of skillsData) {
    const skill = await prisma.skill.upsert({ where: { name: s.name }, update: { category: s.category }, create: s });
    createdSkills[s.name] = skill.id;
  }
  console.log('✅ Created 15 Skills');

  // 2. Create Job Seeker User
  const seekerUser = await prisma.user.upsert({
    where: { email: 'caner.ozturk@example.com' },
    update: {
      passwordHash,
      role: Role.JOB_SEEKER,
      profile: { upsert: { update: { firstName: 'Caner', lastName: 'Öztürk', title: 'Senior Frontend Engineer' }, create: { firstName: 'Caner', lastName: 'Öztürk', title: 'Senior Frontend Engineer' } } }
    },
    create: {
      email: 'caner.ozturk@example.com',
      passwordHash,
      role: Role.JOB_SEEKER,
      profile: {
        create: {
          firstName: 'Caner',
          lastName: 'Öztürk',
          title: 'Senior Frontend Engineer',
          bio: '6+ yıl React, TypeScript ve Next.js deneyimli web yazılım geliştirici.',
          location: 'İstanbul, Türkiye',
          phone: '+90 (555) 234 56 78',
          profileImage: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256'
        }
      },
      educations: {
        create: [
          {
            school: 'İstanbul Teknik Üniversitesi',
            department: 'Bilgisayar Mühendisliği',
            degree: 'Lisans',
            startDate: new Date('2014-09-01'),
            endDate: new Date('2018-06-15')
          }
        ]
      },
      experiences: {
        create: [
          {
            company: 'TechCorp İstanbul',
            position: 'Senior Frontend Developer',
            description: 'E-ticaret platformunda mikro-frontend mimarisi.',
            startDate: new Date('2022-01-01')
          }
        ]
      }
    }
  });
  console.log('✅ Created Seeker User:', seekerUser.email);

  // 3. Create Employer User & Company
  const employerUser = await prisma.user.upsert({
    where: { email: 'selen.yilmaz@trendyol-tech.com' },
    update: {
      passwordHash,
      role: Role.EMPLOYER,
      profile: { upsert: { update: { firstName: 'Selen', lastName: 'Yılmaz', title: 'İnsan Kaynakları Müdürü' }, create: { firstName: 'Selen', lastName: 'Yılmaz', title: 'İnsan Kaynakları Müdürü' } } },
      company: { upsert: { update: { name: 'Trendyol Teknoloji' }, create: { name: 'Trendyol Teknoloji', description: 'Türkiye ve bölgenin en büyük teknoloji ve e-ticaret ekosistemi.' } } }
    },
    create: {
      email: 'selen.yilmaz@trendyol-tech.com',
      passwordHash,
      role: Role.EMPLOYER,
      profile: {
        create: {
          firstName: 'Selen',
          lastName: 'Yılmaz',
          title: 'İnsan Kaynakları Müdürü',
          location: 'İstanbul, Türkiye',
          phone: '+90 (212) 890 00 00'
        }
      },
      company: {
        create: {
          name: 'Trendyol Teknoloji',
          description: 'Türkiye ve bölgenin en büyük teknoloji ve e-ticaret ekosistemi.',
          website: 'https://trendyol.com/careers',
          logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=128',
          location: 'İstanbul (Hibrit)'
        }
      }
    },
    include: {
      company: true
    }
  });
  console.log('✅ Created Employer User & Company:', employerUser.company?.name);

  if (process.env.DEMO_ACCOUNTS_ONLY === 'true') {
    console.log('✅ Demo accounts are ready (password configured from this development seed).');
    return;
  }

  // 4. Create Jobs (3 Jobs)
  const companyId = employerUser.company!.id;

  const job1 = await prisma.job.create({
    data: {
      companyId,
      title: 'Senior React & Frontend Engineer',
      description: 'Günde 15M istek alan Trendyol web platformunun frontend mimarisini üstlenecek Kıdemli React Geliştirici.',
      location: 'İstanbul (Hibrit)',
      workType: WorkType.HYBRID,
      employmentType: EmploymentType.FULL_TIME,
      salaryMin: 110000,
      salaryMax: 140000,
      experienceLevel: 'Senior (5+ Yıl)',
      jobSkills: {
        create: [
          { skillId: createdSkills['React'], requiredLevel: 'Expert', importance: 'HIGH' },
          { skillId: createdSkills['TypeScript'], requiredLevel: 'Expert', importance: 'HIGH' },
          { skillId: createdSkills['Next.js'], requiredLevel: 'Intermediate', importance: 'MEDIUM' },
          { skillId: createdSkills['Docker'], requiredLevel: 'Intermediate', importance: 'MEDIUM' }
        ]
      }
    }
  });

  const job2 = await prisma.job.create({
    data: {
      companyId,
      title: 'Lead Mobile Developer (React Native)',
      description: 'Mobil uygulama mimarisini yönetecek Lead Mobil Geliştirici.',
      location: 'İstanbul (Uzaktan)',
      workType: WorkType.REMOTE,
      employmentType: EmploymentType.FULL_TIME,
      salaryMin: 135000,
      salaryMax: 170000,
      experienceLevel: 'Lead / Executive',
      jobSkills: {
        create: [
          { skillId: createdSkills['React'], requiredLevel: 'Expert', importance: 'HIGH' },
          { skillId: createdSkills['TypeScript'], requiredLevel: 'Expert', importance: 'HIGH' }
        ]
      }
    }
  });

  const job3 = await prisma.job.create({
    data: {
      companyId,
      title: 'Product Designer (UI/UX)',
      description: 'Yapay zeka panellerinin UI/UX tasarımlarını üstlenecek Tasarımcı.',
      location: 'İstanbul (Hibrit)',
      workType: WorkType.HYBRID,
      employmentType: EmploymentType.FULL_TIME,
      salaryMin: 75000,
      salaryMax: 95000,
      experienceLevel: 'Mid Level (2-5 Yıl)',
      jobSkills: {
        create: [
          { skillId: createdSkills['Figma'], requiredLevel: 'Expert', importance: 'HIGH' }
        ]
      }
    }
  });

  console.log('✅ Created 3 Jobs');

  // 5. Create CV & CVSkills for Seeker
  const cv = await prisma.cV.create({
    data: {
      userId: seekerUser.id,
      fileName: 'Caner_Ozturk_CV_2026.pdf',
      filePath: '/uploads/cv/Caner_Ozturk_CV_2026.pdf',
      analysisStatus: 'COMPLETED',
      overallScore: 84,
      cvSkills: {
        create: [
          { skillId: createdSkills['React'], level: 'Expert', source: 'EXTRACTED' },
          { skillId: createdSkills['TypeScript'], level: 'Expert', source: 'EXTRACTED' },
          { skillId: createdSkills['Next.js'], level: 'Intermediate', source: 'EXTRACTED' },
          { skillId: createdSkills['GraphQL'], level: 'Intermediate', source: 'EXTRACTED' },
          { skillId: createdSkills['Jest'], level: 'Intermediate', source: 'EXTRACTED' }
        ]
      },
      aiAnalyses: {
        create: [
          {
            score: 84,
            summary: 'CV\'niz modern frontend ekosistemi açısından oldukça güçlüdür.',
            strengths: ['React', 'TypeScript', 'Next.js', 'Jest'],
            weaknesses: ['Docker', 'AWS'],
            recommendations: [
              'CV\'nizde React projenizi rakamsal metriklerle vurgulayın.',
              'Docker yetkinliği eklemek uyum skorunuzu +12 puan artırır.'
            ]
          }
        ]
      }
    }
  });
  console.log('✅ Created CV & AI Analysis for Seeker');

  // 6. Create Application
  const application = await prisma.application.create({
    data: {
      userId: seekerUser.id,
      jobId: job1.id,
      status: ApplicationStatus.INTERVIEW,
      coverNote: 'AI CV Analizime göre %92 uyum sağladığım pozisyonla yakından ilgileniyorum.'
    }
  });
  console.log('✅ Created Application');

  // 7. Create Favorite
  await prisma.favorite.create({
    data: {
      userId: seekerUser.id,
      jobId: job1.id
    }
  });
  console.log('✅ Created Favorite');

  // 8. Create MatchResult
  await prisma.matchResult.create({
    data: {
      userId: seekerUser.id,
      jobId: job1.id,
      score: 92,
      matchedSkills: ['React', 'TypeScript', 'Next.js'],
      missingSkills: ['Docker', 'AWS'],
      aiSummary: 'Caner Öztürk %92 skorla Trendyol Senior React ilanı için üst düzey uyumludur.'
    }
  });
  console.log('✅ Created MatchResult');

  console.log('🎉 Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
