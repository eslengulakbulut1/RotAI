import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { ToastContainer } from '../components/common/ToastContainer';
import { BrandBackdrop } from '../components/common/BrandBackdrop';
import { Logo } from '../components/common/Logo';

export const AuthLayout: React.FC = () => {
  const { isAuthenticated, isAuthLoading, role } = useAuth();

  if (isAuthLoading) return <main role="status" className="grid min-h-screen place-items-center bg-slate-50 text-sm text-slate-500">Hesap bilgileri kontrol ediliyor…</main>;

  if (isAuthenticated) {
    return <Navigate to={role === 'employer' ? '/employer/dashboard' : '/seeker/dashboard'} replace />;
  }
  return (
    <div className="min-h-screen flex bg-white">
      {/* Left side: Premium Branding & Testimonials Showcase */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-950 via-blue-950 to-blue-900 text-white flex-col justify-between p-12 relative overflow-hidden">
        {/* Background gradient shapes */}
        <div className="absolute top-0 left-0 w-96 h-96 bg-brand-600/20 rounded-full blur-3xl pointer-events-none -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none translate-x-1/2 translate-y-1/2" />

        {/* Brand Header */}
        <Logo tone="light" className="relative z-10" />

        {/* Content Box */}
        <div className="space-y-8 z-10 my-auto py-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-brand-300 text-xs font-semibold border border-slate-700">
            <Sparkles className="w-3.5 h-3.5" /> Bitirme Projesi - Kariyer Platformu
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white leading-tight">
            Geleceğin Yetenekleriyle İnovatif Şirketler Burada Buluşuyor.
          </h1>
          <p className="text-slate-400 text-base leading-relaxed">
            RotAI, yapay zekâ destekli pozisyon eşleştirmeleri ve otonom iş ajanıyla kariyer yolculuğunu kolaylaştırıyor.
          </p>

          <div className="space-y-3 pt-2">
            {[
              '15.000+ Doğrulanmış teknoloji ve kurumsal iş ilanı',
              'Şeffaf çalışma modelleri: Uzaktan, Hibrit, Ofisten',
              'İşverenler ve adaylar için basitleştirilmiş başvuru takibi'
            ].map((feature, i) => (
              <div key={i} className="flex items-center gap-3 text-slate-300 text-sm">
                <CheckCircle2 className="w-5 h-5 text-brand-400 shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom stats showcase */}
        <div className="pt-8 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 z-10">
          <p>© 2026 RotAI. Üniversite Bitirme Projesi.</p>
          <div className="flex gap-4">
            <span>Gizlilik Politikası</span>
            <span>Kullanım Koşulları</span>
          </div>
        </div>
      </div>

      {/* Right side: Form Container */}
      <div className="relative isolate w-full lg:w-1/2 flex flex-col justify-center bg-[linear-gradient(180deg,#F8FAFF_0%,#FFFFFF_100%)] px-6 py-12 lg:px-16 overflow-y-auto">
        <BrandBackdrop variant="auth" />
        <div className="relative z-10 w-full max-w-xl mx-auto rounded-3xl border border-slate-200/80 bg-white/95 backdrop-blur-sm p-6 shadow-sm sm:p-9">
          <Outlet />
        </div>
      </div>
      <ToastContainer />
    </div>
  );
};
