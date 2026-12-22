import { User, Job, Application } from '../types';

export const mockSeekerUser: User = {
  id: 'usr-seeker-1',
  name: 'Caner Öztürk',
  email: 'caner.ozturk@example.com',
  role: 'seeker',
  title: 'Senior Frontend Engineer & UI Specialist',
  phone: '+90 (555) 234 56 78',
  location: 'İstanbul, Türkiye (Hibrit)',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256',
  bio: '6 yılı aşkın süredir modern web teknolojileri (React, TypeScript, Next.js, Tailwind CSS) geliştiren tutkulu bir frontend geliştiriciyim. Yapay zeka araçları ve ölçeklenebilir arayüz mimarileri üzerine odaklanıyorum.',
  skills: [
    'React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'Redux Toolkit',
    'GraphQL', 'Jest / RTL', 'UI/UX Design', 'Vite', 'Figma', 'Node.js'
  ],
  experience: [
    {
      id: 'exp-1',
      title: 'Senior Frontend Developer',
      company: 'TechCorp İstanbul',
      period: '2022 - Halen',
      location: 'İstanbul (Hibrit)',
      description: 'Aylık 2 milyon aktif kullanıcısı olan e-ticaret platformunun frontend mimarisini React ve TypeScript kullanarak sıfırdan yeniden tasarladık. Sayfa yüklenme sürelerini %45 iyileştirdik.'
    },
    {
      id: 'exp-2',
      title: 'Frontend Developer',
      company: 'Digital Solutions Studio',
      period: '2020 - 2022',
      location: 'Ankara (Uzaktan)',
      description: 'Uluslararası müşteriler için SaaS panelleri ve mikro frontend mimarileri geliştirdim. Component kütüphanesini ve tasarım sistemini sıfırdan kurdum.'
    }
  ],
  education: [
    {
      id: 'edu-1',
      school: 'İstanbul Teknik Üniversitesi',
      degree: 'Lisans',
      field: 'Bilgisayar Mühendisliği',
      period: '2014 - 2018'
    }
  ],
  projects: [
    {
      id: 'proj-1',
      name: 'Design System Kit',
      description: 'React ve Tailwind CSS tabanlı, erişilebilir ve 40+ özelleştirilebilir component içeren açık kaynak UI kütüphanesi.',
      tags: ['React', 'TypeScript', 'Tailwind CSS', 'Storybook'],
      link: 'https://github.com/example/design-system'
    }
  ],
  cvUrl: 'caner_ozturk_cv_2026.pdf'
};

export const mockEmployerUser: User = {
  id: 'usr-emp-1',
  name: 'Selen Yılmaz',
  email: 'selen.yilmaz@trendyol-tech.com',
  role: 'employer',
  title: 'Yetenek İşe Alım & IK Müdürü',
  phone: '+90 (212) 890 00 00',
  location: 'İstanbul, Türkiye',
  avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=256',
  companyName: 'Trendyol Teknoloji',
  companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=128',
  companyWebsite: 'https://trendyol.com/careers',
  companySize: '1000+ Çalışan',
  companyAbout: 'Trendyol Teknoloji, Türkiye ve Bölge coğrafyasının en büyük e-ticaret ve teknoloji ekosistemidir. 2000’den fazla mühendisimizle yüksek ölçekli dağıtık sistemler ve AI destekli ürünler geliştiriyoruz.'
};

export const initialJobs: Job[] = [
  {
    id: 'job-1',
    title: 'Senior React & Frontend Engineer',
    company: 'Trendyol Teknoloji',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=128',
    location: 'İstanbul (Hibrit)',
    workType: 'Hibrit',
    jobType: 'Tam Zamanlı',
    experienceLevel: 'Senior (5+ Yıl)',
    salaryRange: '₺110.000 - ₺140.000 / Ay',
    postedAt: '2 gün önce',
    department: 'Yazılım Geliştirme',
    description: 'Trendyol web platformlarının kullanıcı deneyimini mükemmelleştirecek, yüksek performanslı ve modüler frontend mimarileri kuracak Kıdemli React Geliştirici arıyoruz.',
    responsibilities: [
      'Günde 15 milyondan fazla istek alan web arayüzlerinin performans optimizasyonunu gerçekleştirmek.',
      'Mikro frontend (Module Federation) yapısında yeni ürün modülleri geliştirmek.',
      'Junior ve Mid-level geliştiricilere teknik liderlik yapmak.'
    ],
    requirements: [
      'React, TypeScript ve modern state yönetimi konusunda en az 5 yıl tecrübe.',
      'Web Vitals ve sayfa hızlandırma tekniklerine hakimiyet.',
      'Docker ve CI/CD süreçlerine aşinalık.'
    ],
    skills: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'Docker', 'AWS'],
    employerId: 'usr-emp-1',
    status: 'active',
    applicantsCount: 24
  },
  {
    id: 'job-2',
    title: 'Lead Mobile Developer (React Native / iOS)',
    company: 'Getir',
    companyLogo: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&q=80&w=128',
    location: 'İstanbul (Uzaktan)',
    workType: 'Uzaktan',
    jobType: 'Tam Zamanlı',
    experienceLevel: 'Lead / Executive',
    salaryRange: '₺135.000 - ₺170.000 / Ay',
    postedAt: '1 gün önce',
    department: 'Mobil Teknolojiler',
    description: 'Getir mobil uygulamasının hızlı ve güvenilir sipariş teslimat mimarisini yönetecek Lead Mobil Geliştirici ekibimize katılıyor.',
    responsibilities: [
      'Getir mobil uygulamasının çekirdek mimarisini yönetmek ve geliştirmek.',
      'Mobil performans ve bellek optimizasyonlarını yürütmek.'
    ],
    requirements: [
      'React Native ve Swift mimarilerinde 6+ yıl aktif geliştirme deneyimi.',
      'Büyük ölçekli canlı ürün deneyimi.'
    ],
    skills: ['React Native', 'Swift', 'iOS', 'TypeScript', 'Redux'],
    employerId: 'usr-emp-2',
    status: 'active',
    applicantsCount: 18
  },
  {
    id: 'job-3',
    title: 'Product Designer & Design System Specialist',
    company: 'Insider',
    companyLogo: 'https://images.unsplash.com/photo-1572021335469-31706a17aaef?auto=format&fit=crop&q=80&w=128',
    location: 'İstanbul (Hibrit)',
    workType: 'Hibrit',
    jobType: 'Tam Zamanlı',
    experienceLevel: 'Mid Level (2-5 Yıl)',
    salaryRange: '₺75.000 - ₺95.000 / Ay',
    postedAt: '3 gün önce',
    department: 'Ürün & Tasarım',
    description: 'Yapay zeka destekli pazarlama platformumuzun kullanıcı arayüzlerini ve veri görselleştirme panellerini tasarlayacak yetenekli Ürün Tasarımcısı arıyoruz.',
    responsibilities: [
      'Figma üzerinde ölçeklenebilir tasarım sistemleri ve UI bileşenleri hazırlamak.',
      'Geliştirici ekiple ürün teslim süreçlerinde prototipler üzerinden yakın iş birliği kurmak.'
    ],
    requirements: [
      'SaaS yazılımlarında 3+ yıl UI/UX tasarım deneyimi.',
      'Figma, Component Properties ve Prototipleme araçlarına hakimiyet.'
    ],
    skills: ['Figma', 'UI/UX', 'Design Systems', 'Prototyping', 'Tailwind CSS'],
    employerId: 'usr-emp-3',
    status: 'active',
    applicantsCount: 31
  },
  {
    id: 'job-4',
    title: 'Senior Backend Engineer (Go & Microservices)',
    company: 'Papara',
    companyLogo: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&q=80&w=128',
    location: 'İstanbul (Ofisten)',
    workType: 'Ofisten',
    jobType: 'Tam Zamanlı',
    experienceLevel: 'Senior (5+ Yıl)',
    salaryRange: '₺120.000 - ₺155.000 / Ay',
    postedAt: '4 gün önce',
    department: 'Finansal Teknolojiler',
    description: 'Milyonlarca finansal işlemi işleyen yüksek performanslı mikroservis mimarimizi Go dili ile genişletecek Backend Mühendisi arıyoruz.',
    responsibilities: [
      'Yüksek eşzamanlılıklı ödeme mikroservislerini tasarlamak ve kodlamak.',
      'Kafka ve PostgreSQL tabanlı veri akışlarının performanslı çalışmasını sağlamak.'
    ],
    requirements: [
      'Go (Golang) dilinde 4+ yıl prodüksiyon deneyimi.',
      'Docker, Kubernetes ve CI/CD pipelines süreçlerine aşinalık.'
    ],
    skills: ['Go', 'Microservices', 'PostgreSQL', 'Docker', 'Kubernetes'],
    employerId: 'usr-emp-4',
    status: 'active',
    applicantsCount: 15
  },
  {
    id: 'job-5',
    title: 'Full Stack Web Developer (Node.js & React)',
    company: 'Hepsiburada',
    companyLogo: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?auto=format&fit=crop&q=80&w=128',
    location: 'İstanbul (Hibrit)',
    workType: 'Hibrit',
    jobType: 'Tam Zamanlı',
    experienceLevel: 'Mid Level (2-5 Yıl)',
    salaryRange: '₺80.000 - ₺105.000 / Ay',
    postedAt: '5 gün önce',
    department: 'Yazılım Geliştirme',
    description: 'Hepsiburada satıcı paneli ve lojistik entegrasyon ekranlarını geliştirmek üzere uçtan uca Full Stack deneyimi olan yazılımcı arıyoruz.',
    responsibilities: [
      'Node.js ve React ile satıcı yönetim panellerini kodlamak.',
      'MongoDB ve Redis veri katmanlarını optimize etmek.'
    ],
    requirements: [
      'Fullstack web geliştirmede en az 3 yıl deneyim.',
      'Node.js ve React mimarisinde yetkinlik.'
    ],
    skills: ['Node.js', 'React', 'TypeScript', 'MongoDB', 'Redis'],
    employerId: 'usr-emp-5',
    status: 'active',
    applicantsCount: 42
  }
];

export const initialApplications: Application[] = [
  {
    id: 'app-1',
    jobId: 'job-1',
    jobTitle: 'Senior React & Frontend Engineer',
    companyName: 'Trendyol Teknoloji',
    companyLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=128',
    applicantId: 'usr-seeker-1',
    applicantName: 'Caner Öztürk',
    applicantTitle: 'Senior Frontend Engineer',
    applicantEmail: 'caner.ozturk@example.com',
    applicantPhone: '+90 (555) 234 56 78',
    applicantAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256',
    appliedAt: '2026-09-30',
    status: 'Mülakat',
    coverNote: 'CV analizi sonucuma göre %92 uyum sağladığım bu pozisyona başvurmaktan heyecan duyuyorum.',
  },
  {
    id: 'app-2',
    jobId: 'job-5',
    jobTitle: 'Full Stack Web Developer (Node.js & React)',
    companyName: 'Hepsiburada',
    companyLogo: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?auto=format&fit=crop&q=80&w=128',
    applicantId: 'usr-seeker-1',
    applicantName: 'Caner Öztürk',
    applicantTitle: 'Senior Frontend Engineer',
    applicantEmail: 'caner.ozturk@example.com',
    applicantPhone: '+90 (555) 234 56 78',
    applicantAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256',
    appliedAt: '2026-09-25',
    status: 'Kabul Edildi',
    coverNote: 'Fullstack React ve Node.js yetkinliklerim ilan şartlarıyla tam örtüşüyor.',
  }
];

export const platformStats = [
  { value: '94.800+', label: 'AI Analizi Edilmiş CV' },
  { value: '%93', label: 'Eşleşme İsabet Oranı' },
  { value: '15.000+', label: 'Aktif İlan' },
  { value: '4.500+', label: 'Teknoloji Şirketi' }
];

export const platformFeatures = [
  {
    icon: 'Sparkles',
    title: 'Akıllı CV Analizi & Skorlama',
    description: 'CV\'niz saniyeler içinde doğal dil işleme (NLP) algoritmalarıyla taranır, 100 üzerinden net CV puanınız ve çıkarılan becerileriniz belirlenir.'
  },
  {
    icon: 'Target',
    title: '% Oranlı CV–İlan Eşleştirmesi',
    description: 'Her iş ilanı için özgeçmişinizle ne kadar örtüştüğünüzü (%92, %86 Uyum) anında görürsünüz.'
  },
  {
    icon: 'AlertCircle',
    title: 'Eksik Beceri (Skill Gap) Analizi',
    description: 'İstediğiniz pozisyonlara girmek için geliştirmeniz gereken eksik becerileri (Docker, AWS) öncelik seviyelerine göre keşfedin.'
  },
  {
    icon: 'Zap',
    title: 'Kişiselleştirilmiş AI Önerileri',
    description: 'CV\'nizin hangi bölümlerini geliştirmeniz gerektiğine dair yapay zekadan eyleme dökülebilir tavsiyeler alın.'
  }
];
