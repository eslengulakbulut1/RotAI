import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Briefcase,
  User as UserIcon,
  Bookmark,
  FileText,
  PlusCircle,
  Users,
  Building,
  LogOut,
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
  Sparkles,
  Target,
  FileSearch,
  ArrowRightLeft,
  WandSparkles,
  Bot,
  Video,
  Bell,
} from 'lucide-react';
import { Button } from './Button';
import { NotificationBell } from './NotificationBell';
import { CompanyAvatar } from './CompanyAvatar';
import { Logo } from './Logo';

export const Navbar: React.FC = () => {
  const { user, role, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const brandName = role === 'employer' ? user?.companyName || 'Şirketiniz' : user?.name || 'Kullanıcı';
  const brandLogo = role === 'employer' ? user?.companyLogo : user?.avatar;

  const seekerLinks = [
    { label: 'Genel Bakış', path: '/seeker/dashboard', icon: LayoutDashboard },
    { label: 'CV Analizi', path: '/seeker/cv-analysis', icon: FileSearch },
    { label: 'CV Stüdyosu', path: '/seeker/cv-studio', icon: WandSparkles },
    { label: 'Uyum Analizlerim', path: '/seeker/match-analysis', icon: Target },
    { label: 'Başvurularım', path: '/seeker/applications', icon: FileText },
    { label: 'Kariyer Ajanı', path: '/seeker/agent', icon: Bot },
    { label: 'Favoriler', path: '/seeker/favorites', icon: Bookmark },
    { label: 'Profilim', path: '/seeker/profile', icon: UserIcon }
  ];

  const employerLinks = [
    { label: 'İşveren Paneli', path: '/employer/dashboard', icon: LayoutDashboard },
    { label: 'İlanlarım', path: '/employer/jobs', icon: Briefcase },
    { label: 'İlan Oluştur', path: '/employer/jobs/new', icon: PlusCircle },
    { label: 'Aday Yönetimi', path: '/employer/candidate-management', icon: Users },
    { label: 'Çevrimiçi Mülakatlar', path: '/employer/interviews', icon: Video },
    { label: 'Bildirimler', path: '/employer/notifications', icon: Bell },
    { label: 'Şirket Profili', path: '/employer/profile', icon: Building }
  ];

  const activeLinks = role === 'employer' ? employerLinks : seekerLinks;
  const seekerDesktopOrder = ['/seeker/dashboard', '/seeker/cv-analysis', '/seeker/agent', '/seeker/applications'];
  const isDashboard = location.pathname.startsWith('/seeker') || location.pathname.startsWith('/employer');
  const desktopLinks = isDashboard ? [] : role === 'seeker'
    ? seekerLinks.filter(link => seekerDesktopOrder.includes(link.path)).sort((a, b) => seekerDesktopOrder.indexOf(a.path) - seekerDesktopOrder.indexOf(b.path))
    : employerLinks;
  const showDesktopJobsLink = !isAuthenticated || role !== 'seeker';
  const employerPageTitles = [
    { path: '/employer/dashboard', label: 'İşveren Paneli' },
    { path: '/employer/jobs/new', label: 'Yeni İlan Oluştur' },
    { path: '/employer/jobs', label: 'İlanlarım' },
    { path: '/employer/candidates', label: 'Aday Yönetimi' },
    { path: '/employer/applications', label: 'Aday Yönetimi' },
    { path: '/employer/candidate-management', label: 'Aday Yönetimi' },
    { path: '/employer/interviews', label: 'Çevrimiçi Mülakatlar' },
    { path: '/employer/notifications', label: 'Bildirimler' },
    { path: '/employer/profile', label: 'Şirket Profili' }
  ];
  const employerPageTitle = role === 'employer'
    ? employerPageTitles.find(item => location.pathname === item.path || (item.path !== '/employer/jobs' && location.pathname.startsWith(`${item.path}/`)) || (item.path === '/employer/jobs' && location.pathname.startsWith('/employer/jobs/')))?.label || 'İşveren Paneli'
    : null;

  const handleRoleSwitch = () => {
    setProfileDropdownOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      {/* Top Banner Notice */}
      <div className="border-b border-slate-800 bg-slate-900 px-3 py-1 text-[11px] text-slate-200 sm:px-4 sm:py-1.5 sm:text-xs">
        <div className="mx-auto flex w-full items-center justify-between gap-2 px-1 sm:px-2 lg:px-0">
          <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-slate-100 font-semibold bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
              <Sparkles className="w-3 h-3 shrink-0 text-sky-300" /> <span className="hidden sm:inline">Yapay zekâ destekli kariyer platformu</span><span className="sm:hidden">AI kariyer platformu</span>
            </span>
            <span className="hidden md:inline text-slate-400">
              CV analizi, ilan uyumu ve başvuru süreçleri tek yerde.
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated && (
              <button
                onClick={handleRoleSwitch}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-medium text-slate-100 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs rounded-full transition-colors border border-white/15"
              >
                <ArrowRightLeft className="w-3 h-3 text-brand-400" />
                {role === 'seeker' ? 'İşveren Moduna Geç' : 'Aday Moduna Geç'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Brand Logo */}
          <Logo size="navbar" className="group items-center gap-2.5" />

          {/* Desktop Navigation Links */}
          <nav className="mr-6 hidden min-w-0 flex-1 items-center gap-2 overflow-hidden xl:flex">
            {role === 'employer' && isDashboard ? (
              <span aria-current="page" className="whitespace-nowrap rounded-xl bg-blue-50 px-2 py-2 text-sm font-semibold text-blue-700">
                {employerPageTitle}
              </span>
            ) : showDesktopJobsLink && (
              <Link
                to="/jobs"
                className={`whitespace-nowrap rounded-xl px-2 py-2 text-sm font-medium transition-colors ${
                  location.pathname === '/jobs'
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                İş İlanları
              </Link>
            )}

            {isAuthenticated &&
              desktopLinks.map((link) => {
                const Icon = link.icon;
                const isActive = location.pathname === link.path || (link.path === '/seeker/cv-studio' && location.pathname.startsWith('/seeker/cv-studio/'));
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                    {link.label}
                  </Link>
                );
              })}
          </nav>

          {/* User Auth Buttons / Profile Menu */}
          <div className="ml-auto hidden shrink-0 items-center gap-3 xl:flex">
            {isAuthenticated ? (
              <div className="flex shrink-0 items-center gap-2.5">
              <div className="ml-auto shrink-0"><NotificationBell /></div>
              <span aria-hidden="true" className="h-6 w-px bg-slate-200" />
              <div className="relative">
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex shrink-0 items-center gap-2.5 rounded-xl border border-transparent p-1.5 pr-3 transition-colors hover:border-slate-200 hover:bg-slate-100"
                >
                  <CompanyAvatar name={brandName} logo={brandLogo} fallbackLabel={`${brandName} ${role === 'employer' ? 'logosu' : 'profil fotoğrafı'}`} className="w-9 h-9 shrink-0 rounded-full" />
                  <div className="hidden max-w-[170px] shrink-0 text-left xl:block">
                    <p className="truncate whitespace-nowrap text-sm font-semibold leading-tight text-slate-900">{user?.name}</p>
                    <p className="whitespace-nowrap text-xs text-slate-500">
                      {role === 'employer' ? user?.companyName || 'İşveren' : 'İş Arayan'}
                    </p>
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                </button>

                {/* Dropdown menu */}
                {profileDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-72 min-w-[280px] max-w-[calc(100vw-1rem)] rounded-2xl border border-slate-200 bg-white py-2 shadow-xl z-50 animate-scale-up"
                    onClick={() => setProfileDropdownOpen(false)}
                  >
                    <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                      <CompanyAvatar name={brandName} logo={brandLogo} className="h-11 w-11 shrink-0 rounded-full" fallbackLabel={`${brandName} logosu`}/>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{user?.name || brandName}</p>
                        <p className="truncate text-xs text-slate-500">{user?.email}</p>
                        <div className="mt-1.5 flex min-w-0 items-center gap-1.5 overflow-hidden">
                          <span className="whitespace-nowrap rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">{role === 'employer' ? 'İşveren Hesabı' : 'Aday Hesabı'}</span>
                          {role === 'seeker' && user?.cvAnalysis?.score != null && <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">CV Skoru: %{user.cvAnalysis.score}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="py-1">
                      {role === 'seeker' ? (
                        <>
                          <Link
                            to="/seeker/dashboard"
                            className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <LayoutDashboard className="w-4 h-4 text-slate-400" />
                            Aday Dashboard
                          </Link>
                          <Link
                            to="/seeker/cv-analysis"
                            className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <FileSearch className="w-4 h-4 text-brand-600" />
                            {user?.cvAnalysis?.score ? `CV Analizi (%${user.cvAnalysis.score})` : 'CV Analizi (Yüklenmedi)'}
                          </Link>
                          <Link
                            to="/seeker/match-analysis"
                            className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <Target className="w-4 h-4 text-slate-400" />
                            Uyum Analizlerim
                          </Link>
                          <Link
                            to="/seeker/favorites"
                            className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <Bookmark className="h-4 w-4 text-slate-400" />
                            Favoriler
                          </Link>
                          <Link
                            to="/seeker/profile"
                            className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <UserIcon className="h-4 w-4 text-slate-400" />
                            Profilim
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            to="/employer/dashboard"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <LayoutDashboard className="w-4 h-4 text-slate-400" />
                            İşveren Dashboard
                          </Link>
                          <Link
                            to="/employer/candidate-management"
                            className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <Users className="w-4 h-4 text-brand-600" />
                            Aday Yönetimi
                          </Link>
                        </>
                      )}
                    </div>

                    <div className="pt-1 border-t border-slate-100">
                      <button
                        onClick={() => {
                          logout();
                          navigate('/login');
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 font-medium"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        Çıkış Yap
                      </button>
                    </div>
                  </div>
                )}
              </div></div>
            ) : (
              <div className="flex items-center gap-3">
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="font-semibold text-slate-700">
                    Giriş Yap
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm" className="font-semibold shadow-sm">
                    Kayıt Ol
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu toggle */}
          <div className="flex items-center gap-2 xl:hidden">
            {isAuthenticated && <NotificationBell />}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-6 space-y-3">
          {isAuthenticated && (
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl mb-3">
              <CompanyAvatar name={brandName} logo={brandLogo} fallbackLabel={`${brandName} ${role === 'employer' ? 'logosu' : 'profil fotoğrafı'}`} className="w-10 h-10 rounded-full" />
              <div>
                <p className="font-bold text-slate-900 text-sm">{brandName}</p>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
          )}

          <div className="space-y-1">
            {role === 'employer' && isDashboard ? (
              <p aria-current="page" className="px-3 py-2 text-base font-semibold text-blue-700">{employerPageTitle}</p>
            ) : (
              <Link
                to="/jobs"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100"
              >
                İş İlanları
              </Link>
            )}

            {isAuthenticated &&
              activeLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Icon className="w-5 h-5 text-brand-600" />
                    {link.label}
                  </Link>
                );
              })}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2">
            {isAuthenticated ? (
              <Button
                variant="outline"
                className="w-full justify-start text-rose-600"
                leftIcon={<LogOut className="w-4 h-4" />}
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                  navigate('/login');
                }}
              >
                Çıkış Yap
              </Button>
            ) : (
              <div className="flex flex-col gap-2">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Giriş Yap
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Kayıt Ol
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
