import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BriefcaseBusiness, Check, FileSearch, MapPin, Search,
  ShieldCheck, Sparkles, Target, Users
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { BrandBackdrop } from '../components/common/BrandBackdrop';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';

const features = [
  { icon: FileSearch, title: 'CV’nizi anlayan analiz', text: 'Deneyim ve yetkinliklerinizi görünür kılın; güçlü yönlerinizi ve gelişim alanlarınızı keşfedin.' },
  { icon: Target, title: 'Açık eşleşme bilgisi', text: 'İlanlarla becerilerinizin nerede örtüştüğünü ve hangi alanlarda gelişebileceğinizi inceleyin.' },
  { icon: BriefcaseBusiness, title: 'Başvurular tek yerde', text: 'İlanları kaydedin, başvurularınızı takip edin ve kariyer sürecinizi düzenli tutun.' },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { setFilters } = useData();
  const { isAuthenticated, role } = useAuth();
  const [heroSearch, setHeroSearch] = useState('');
  const [heroLocation, setHeroLocation] = useState('');
  const [activeStep, setActiveStep] = useState(0);
  const [isDeckHovered, setIsDeckHovered] = useState(false);

  useEffect(() => {
    if (isDeckHovered) return;
    const timer = window.setInterval(() => setActiveStep(current => (current + 1) % 3), 3500);
    return () => window.clearInterval(timer);
  }, [isDeckHovered]);

  const steps = [
    { title: 'CV Analizi', description: 'Becerileriniz ve deneyiminiz AI ile otomatik çıkarılır.', icon: FileSearch, badge: 'Hazır olduğunda', tone: 'slate', detail: 'Profilinizdeki güçlü yönler ve gelişim alanları görünür hale gelir.' },
    { title: 'Size Uygun İlanları Keşfedin', description: 'Beceri ve tercihlerinize göre en yüksek uyum skorlu ilanlar listelenir.', icon: BriefcaseBusiness, badge: '%92 uyum', tone: 'blue', detail: 'Size en yakın fırsatları eşleşme puanıyla birlikte inceleyin.' },
    { title: 'Sürecinizi Takip Edin', description: 'Başvurular, otonom ajan aksiyonları ve gelişim alanları tek yerde.', icon: Users, badge: 'Takipte', tone: 'emerald', detail: 'Kariyer yolculuğunuzdaki tüm adımları kolayca yönetin.' }
  ] as const;

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setFilters(previous => ({ ...previous, search: heroSearch, location: heroLocation }));
    navigate('/jobs');
  };

  return (
    <div className="pb-16">
      <section className="relative isolate overflow-hidden border-b border-slate-200 bg-slate-50">
        <div aria-hidden="true" className="absolute -right-40 -top-48 -z-10 h-[34rem] w-[34rem] rounded-full bg-blue-100/70 blur-3xl" />

        <BrandBackdrop variant="hero" />

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
          <div className="landing-enter max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/75 px-3 py-1.5 text-xs font-semibold text-blue-800 shadow-sm backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" /> Yapay zekâ destekli kariyer platformu
            </span>
            <h1 className="mt-6 font-heading text-4xl font-extrabold leading-[1.1] tracking-tight text-slate-950 sm:text-5xl lg:text-[56px]">
              Kariyerinize yön verin,<br />
              <span className="bg-gradient-to-r from-[#2563EB] via-[#635BFF] to-[#2563EB] bg-clip-text text-transparent">fırsatları yakalayın.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              CV’nizi saniyeler içinde analiz edin, uyum skorunuzu görün ve başvurularınızı otonom olarak yönetin.
            </p>
            <form onSubmit={handleSearch} className="mt-7 grid gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg shadow-slate-200/60 transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-600/10 sm:grid-cols-[1fr_1fr_auto]">
              <label className="flex min-w-0 items-center gap-2.5 rounded-xl px-3 focus-within:bg-slate-50">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="sr-only">Pozisyon, yetenek veya şirket</span>
                <input value={heroSearch} onChange={event => setHeroSearch(event.target.value)} placeholder="Pozisyon veya yetenek" className="w-full border-0 bg-transparent py-3 text-sm outline-none ring-0 focus:border-0 focus:ring-0" />
              </label>
              <label className="flex min-w-0 items-center gap-2.5 rounded-xl px-3 focus-within:bg-slate-50 sm:border-l sm:border-slate-100">
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="sr-only">Şehir veya uzaktan</span>
                <input value={heroLocation} onChange={event => setHeroLocation(event.target.value)} placeholder="Şehir veya uzaktan" className="w-full border-0 bg-transparent py-3 text-sm outline-none ring-0 focus:border-0 focus:ring-0" />
              </label>
              <Button type="submit" className="min-h-11 px-5">İlan ara <ArrowRight className="ml-2 h-4 w-4" /></Button>
            </form>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-700" /> Kontrol sizde</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-emerald-700" /> Şeffaf eşleşme bilgisi</span>
            </div>
          </div>

          <div className="landing-enter landing-enter-delay relative mx-auto w-full max-w-xl lg:ml-auto">
            <div aria-hidden="true" className="pointer-events-none absolute -inset-16 -z-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(96,165,250,0.24),rgba(191,219,254,0.12)_42%,transparent_72%)] blur-3xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-6 top-8 -z-10 h-40 w-40 rounded-full bg-indigo-200/30 blur-3xl" />
              <div className="relative" onMouseEnter={() => setIsDeckHovered(true)} onMouseLeave={() => setIsDeckHovered(false)} onFocus={() => setIsDeckHovered(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDeckHovered(false); }}>
                <div className="relative h-60 [perspective:1000px] sm:h-64" aria-live="polite">
                  {steps.map((step, index) => {
                    const Icon = step.icon;
                    const isFront = activeStep === index;
                    return <article key={step.title} aria-hidden={!isFront} className={`absolute inset-x-0 top-0 flex h-52 flex-col justify-between overflow-hidden rounded-3xl border bg-white/90 p-6 shadow-[0_22px_60px_-24px_rgba(30,64,175,0.32)] backdrop-blur-xl transition duration-500 ease-out sm:h-56 sm:p-7 ${isFront ? 'z-20 translate-y-0 rotate-0 scale-100 opacity-100' : 'pointer-events-none z-10 translate-y-4 rotate-[-2deg] scale-[0.94] opacity-0'} ${step.tone === 'blue' ? 'border-blue-100/90' : step.tone === 'emerald' ? 'border-emerald-100/90' : 'border-slate-200/90'}`}>
                      <div aria-hidden="true" className={`absolute -right-12 -top-16 h-44 w-44 rounded-full blur-3xl ${step.tone === 'blue' ? 'bg-blue-200/50' : step.tone === 'emerald' ? 'bg-emerald-200/40' : 'bg-slate-200/70'}`} />
                      <div className="relative flex items-start justify-between gap-3"><span className={`rounded-2xl p-3.5 shadow-sm ${step.tone === 'blue' ? 'bg-blue-50 text-blue-700' : step.tone === 'emerald' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}><Icon className="h-6 w-6" /></span><span className="rounded-full border border-slate-200/80 bg-white/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">0{index + 1} <span className="text-slate-300">/</span> 03</span></div>
                      <div className="relative"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-bold tracking-tight text-slate-900">{step.title}</h3><span className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${step.tone === 'blue' ? 'bg-blue-50 text-blue-700' : step.tone === 'emerald' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>{step.tone === 'emerald' && <Check className="mr-1 inline h-3.5 w-3.5"/>}{step.badge}</span></div><p className="mt-2 text-sm leading-6 text-slate-600">{step.description}</p><p className="mt-1 text-xs text-slate-400">{step.detail}</p></div>
                    </article>;
                  })}
                </div>
                <div className="mt-3 flex items-center justify-center gap-2" role="group" aria-label="Kariyer adımını seçin">{steps.map((step, index) => <button key={step.title} type="button" aria-label={`${index + 1}. adım: ${step.title}`} aria-pressed={activeStep === index} onClick={() => setActiveStep(index)} className={`h-2 rounded-full transition-all duration-500 ease-out ${activeStep === index ? 'w-6 bg-brand-600' : 'w-2 bg-slate-300 hover:bg-slate-400'}`} />)}</div>
              </div>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden border-y border-slate-200/70 bg-[radial-gradient(ellipse_at_top,rgba(219,234,254,0.6),transparent_58%),linear-gradient(180deg,#f8fafc_0%,#f1f5f9_100%)] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-8 -z-10 h-80 w-80 rounded-full bg-blue-200/30 blur-3xl" />
        <svg aria-hidden="true" viewBox="0 0 1200 440" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full select-none opacity-[0.08] md:block motion-reduce:opacity-[0.04]" fill="none">
          <ellipse cx="600" cy="220" rx="490" ry="138" transform="rotate(-13 600 220)" stroke="#2563EB" strokeWidth="1.2" strokeDasharray="5 9" />
          <ellipse cx="600" cy="220" rx="390" ry="190" transform="rotate(16 600 220)" stroke="#635BFF" strokeWidth="1.1" strokeDasharray="3 10" />
          <g className="[transform-box:view-box] origin-center animate-[spin_24s_linear_infinite] motion-reduce:animate-none">
            <circle cx="600" cy="82" r="4" fill="#2563EB" />
            <circle cx="600" cy="82" r="9" fill="#2563EB" opacity="0.12" />
          </g>
          <g className="[transform-box:view-box] origin-center animate-[spin_21s_linear_infinite] motion-reduce:animate-none">
            <circle cx="990" cy="220" r="3.5" fill="#635BFF" />
            <circle cx="990" cy="220" r="8" fill="#635BFF" opacity="0.12" />
          </g>
          <g className="[transform-box:view-box] origin-center animate-[spin_26s_linear_infinite] motion-reduce:animate-none">
            <circle cx="600" cy="30" r="3" fill="#2563EB" />
          </g>
        </svg>
        <div className="relative z-10 mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex rounded-full border border-blue-200/80 bg-blue-50/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700 shadow-sm">ROTAI İLE</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Kariyer arayışınızı tek yerde toplayın</h2>
          <p className="mt-4 text-sm leading-6 text-slate-600">İhtiyacınız olan araçlara sade ve anlaşılır bir akışla ulaşın.</p>
        </div>
        <div className="relative mt-10 grid gap-4 md:grid-cols-3">
          <div aria-hidden="true" className="pointer-events-none absolute left-1/3 top-1/2 z-0 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 md:flex"><span className="w-6 border-t border-dashed border-blue-300/80"/><ArrowRight className="h-4 w-4 text-blue-400"/><span className="w-6 border-t border-dashed border-blue-300/80"/></div>
          <div aria-hidden="true" className="pointer-events-none absolute left-2/3 top-1/2 z-0 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 md:flex"><span className="w-6 border-t border-dashed border-blue-300/80"/><ArrowRight className="h-4 w-4 text-blue-400"/><span className="w-6 border-t border-dashed border-blue-300/80"/></div>
          {features.map(({ icon: Icon, title, text }, index) => (
            <article key={title} className="landing-card relative z-10 rounded-2xl border border-slate-200 bg-white/95 p-6 shadow-sm shadow-slate-900/[0.02] transition duration-300 ease-out hover:-translate-y-1 hover:border-blue-500 hover:shadow-xl hover:shadow-blue-900/10">
              <span className="inline-flex rounded-xl bg-blue-50 p-3 text-blue-700"><Icon className="h-5 w-5" /></span>
              <div className="mt-5 flex items-center justify-between"><p className="text-xs font-semibold text-slate-400">0{index + 1}</p>{index === 0 ? <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">PDF &amp; Görsel · %92 uyum</span> : index === 1 ? <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">Beceri eşleşmesi</span> : <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Otomatik takip</span>}</div>
              <h3 className="mt-1 text-lg font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              {index === 1 && <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-[72%] rounded-full bg-gradient-to-r from-blue-600 to-indigo-500" /></div>}
              {index === 2 && <div className="mt-4 flex gap-1.5"><span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-medium text-blue-700">Başvuruldu</span><span className="rounded-full bg-violet-50 px-2 py-1 text-[10px] font-medium text-violet-700">Mülakat</span></div>}
            </article>
          ))}
        </div>
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-slate-900 px-6 py-9 text-white sm:px-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl"><p className="text-sm font-semibold text-blue-200">{isAuthenticated ? 'RotAI yanınızda' : 'Bir sonraki adımınız bugün'}</p><h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{isAuthenticated ? (role === 'employer' ? 'Doğru adayları hızla keşfedin.' : 'Bir sonraki adımınız hazır.') : 'Kariyerinizi otonom kariyer ajanıyla yönetin.'}</h2><p className="mt-2 text-sm leading-6 text-slate-300">{isAuthenticated ? (role === 'employer' ? 'İlanlarınızı yönetin, ön eleme sonuçlarını inceleyin ve başvuruları tek panelden takip edin.' : 'CV analizinizi güncelleyin veya otonom kariyer ajanınızla yeni eşleşmelere göz atın.') : 'CV’nizi yükleyin, en uygun ilanları anında görün ve başvurularınızı tek panelden takip edin.'}</p></div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {isAuthenticated ? (role === 'employer' ? <>
              <Link to="/employer/dashboard" className="w-full sm:w-auto"><Button variant="primary" className="w-full sm:w-auto">İşveren paneline git</Button></Link>
              <Link to="/employer/candidate-management" className="w-full sm:w-auto"><Button variant="light" className="w-full sm:w-auto text-[#0B1221] hover:bg-blue-50">Adayları yönet</Button></Link>
            </> : <>
              <Link to="/seeker/cv-analysis" className="w-full sm:w-auto"><Button variant="primary" className="w-full sm:w-auto">CV analizine geç</Button></Link>
              <Link to="/seeker/agent" className="w-full sm:w-auto"><Button variant="light" className="w-full sm:w-auto text-[#0B1221] hover:bg-blue-50">Kariyer Ajanını aç</Button></Link>
            </>) : <>
              <Link to="/register" className="w-full sm:w-auto"><Button variant="primary" className="w-full sm:w-auto">Ücretsiz hesap oluştur</Button></Link>
              <Link to="/jobs" className="w-full sm:w-auto"><Button variant="light" className="w-full sm:w-auto text-[#0B1221] hover:bg-blue-50">İlanları incele</Button></Link>
            </>}
          </div>
        </div>
      </section>
    </div>
  );
};
