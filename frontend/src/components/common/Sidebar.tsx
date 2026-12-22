import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  Bookmark,
  User as UserIcon,
  PlusCircle,
  Users,
  Building,
  Sparkles,
  FileSearch,
  Target,
  WandSparkles,
  Bot,
  Video,
  Bell,
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { role, user } = useAuth();
  const location = useLocation();

  const seekerItems = [
    { label: 'Genel Bakış', path: '/seeker/dashboard', icon: LayoutDashboard },
    { label: 'İş İlanları', path: '/jobs', icon: Briefcase },
    { label: 'CV Analizi', path: '/seeker/cv-analysis', icon: FileSearch },
    { label: 'CV Stüdyosu', path: '/seeker/cv-studio', icon: WandSparkles },
    { label: 'Uyum Analizlerim', path: '/seeker/match-analysis', icon: Target },
    { label: 'Başvurularım', path: '/seeker/applications', icon: FileText },
    { label: 'Kariyer Ajanı', path: '/seeker/agent', icon: Bot },
    { label: 'Favori İlanlarım', path: '/seeker/favorites', icon: Bookmark },
    { label: 'Profilim', path: '/seeker/profile', icon: UserIcon }
  ];

  const employerItems = [
    { label: 'İşveren Paneli', path: '/employer/dashboard', icon: LayoutDashboard },
    { label: 'İlanlarım', path: '/employer/jobs', icon: Briefcase },
    { label: 'Yeni İlan Oluştur', path: '/employer/jobs/new', icon: PlusCircle },
    { label: 'Aday Yönetimi', path: '/employer/candidate-management', icon: Users },
    { label: 'Çevrimiçi Mülakatlar', path: '/employer/interviews', icon: Video },
    { label: 'Bildirimler', path: '/employer/notifications', icon: Bell },
    { label: 'Şirket Profili', path: '/employer/profile', icon: Building }
  ];

  const items = role === 'employer' ? employerItems : seekerItems;

  return (
    <aside className="sticky top-0 hidden h-screen max-h-screen w-60 shrink-0 self-start overflow-y-auto overscroll-contain border-r border-slate-200 bg-white px-3 py-5 lg:block xl:w-64">
      <div className="relative isolate min-h-full overflow-hidden">
        <img aria-hidden="true" alt="" src="/rotai-logo.png" className="pointer-events-none select-none absolute -bottom-10 -left-10 z-0 h-56 w-56 object-contain opacity-[0.04]" />
        <div className="relative z-10">
      <nav aria-label="Ana menü" className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path || (item.path === '/jobs' && location.pathname.startsWith('/jobs/')) || (item.path === '/seeker/cv-studio' && location.pathname.startsWith('/seeker/cv-studio/'));

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* AI Score Badge Widget */}
      <div className="mt-6 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-800">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-700" />
          <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
            {role === 'employer'
              ? 'AI Talent Engine'
              : user?.cvAnalysis?.score
              ? `AI CV Skoru: ${user.cvAnalysis.score}/100`
              : 'AI CV Skoru: Yüklenmedi'}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          {role === 'employer'
            ? 'İlanlarınız için en yüksek uyum skorlu adaylar eşleştirildi.'
            : user?.cvAnalysis?.missingSkills?.[0]
            ? `${user.cvAnalysis.missingSkills[0].name} ekleyerek skorunuzu yükseltebilirsiniz.`
            : 'CV yükleyerek 5 saniyede yapay zeka analizini başlatın.'}
        </p>
        <Link to={role === 'employer' ? '/employer/candidate-management' : '/seeker/cv-analysis'} className="mt-2 flex w-full items-center justify-center rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 ring-1 ring-slate-200 transition-colors hover:bg-blue-50">
          {role === 'employer' ? 'Eşleşmeleri İncele' : user?.cvAnalysis?.score ? 'CV Analizine Git' : 'CV Yükle'}
        </Link>
      </div>
        </div>
      </div>
    </aside>
  );
};
