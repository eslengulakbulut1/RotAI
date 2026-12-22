import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { api } from '../../services/api';
import { mapBackendApplication, mapBackendJob } from '../../services/mappers';
import type { Application, Job, InterviewSession, DiscoveredJob } from '../../types';
import { StatusBadge, Badge } from '../../components/common/Badge';
import { JobCard } from '../../components/jobs/JobCard';
import { CompanyAvatar } from '../../components/common/CompanyAvatar';
import { Button } from '../../components/common/Button';
import {
  Sparkles,
  FileSearch,
  AlertCircle,
  Target,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  FileText,
  Bookmark,
  Calendar,
  Eye,
  Zap,
  BookOpen
} from 'lucide-react';

export const SeekerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { cvAnalysis } = useData();
  const navigate = useNavigate();
  const [userApplications, setUserApplications] = useState<Application[]>([]);
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);
  const [secondaryError, setSecondaryError] = useState('');
  const [agentJobs, setAgentJobs] = useState<DiscoveredJob[]>([]);
  const [activeRecommendation, setActiveRecommendation] = useState(0);
  const [recommendationsPaused, setRecommendationsPaused] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.applications.getAll(), api.jobs.getAll(), api.matches.getAll(), api.interviews.getMine(), api.agent.getJobs()])
      .then(([applicationsResult, jobsResult, matchesResult, interviewsResult, agentJobsResult]) => {
        if (!active) return;
        if (applicationsResult.status === 'fulfilled') { setUserApplications(applicationsResult.value.map(mapBackendApplication)); setLoadError(''); }
        else setLoadError((applicationsResult.reason as any)?.message || 'Başvurular yüklenemedi.');
        if (interviewsResult.status === 'fulfilled') setInterviews(interviewsResult.value as InterviewSession[]);
        if (agentJobsResult.status === 'fulfilled') setAgentJobs((agentJobsResult.value as DiscoveredJob[]).filter(job => job.status !== 'SKIPPED' && job.status !== 'FAILED').sort((a, b) => b.matchScore - a.matchScore).slice(0, 8));
        if (jobsResult.status === 'fulfilled') {
          const scores = new Map<string, number>(matchesResult.status === 'fulfilled' ? matchesResult.value.map((match: any) => [match.jobId, match.score]) : []);
          const normalizeSkill = (value: string) => value.trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const cvSkills = [...new Set([...(cvAnalysis.detectedSkills || []), ...(cvAnalysis.detailedSkills || []).map(skill => skill.standardizedName || skill.name)].map(normalizeSkill).filter(Boolean))];
          setRecommendedJobs(jobsResult.value.map(mapBackendJob)
          .map((job: Job) => {
            const persistedScore = scores.get(job.id);
            const matchingSkills = job.skills.filter(skill => cvSkills.includes(normalizeSkill(skill))).length;
            const fallbackScore = cvSkills.length && job.skills.length ? Math.round(matchingSkills / job.skills.length * 100) : 0;
            return { ...job, matchScore: persistedScore ?? (cvAnalysis.isAnalyzed ? fallbackScore : undefined) };
          })
          .sort((a: Job, b: Job) => (b.matchScore ?? -1) - (a.matchScore ?? -1))
          .slice(0, 4));
        } else setSecondaryError('İlan önerileri yüklenemedi.');
        if (matchesResult.status === 'rejected' || interviewsResult.status === 'rejected') setSecondaryError('Bazı öneri veya mülakat bilgileri yüklenemedi.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, cvAnalysis.isAnalyzed, cvAnalysis.detectedSkills, cvAnalysis.detailedSkills]);

  useEffect(() => {
    if (recommendationsPaused) return;
    const timer = window.setInterval(() => setActiveRecommendation(index => (index + 1) % Math.max(1, agentJobs.length || recommendedJobs.length)), 4000);
    return () => window.clearInterval(timer);
  }, [recommendationsPaused, agentJobs.length, recommendedJobs.length]);

  const agentRecommendations = agentJobs.length > 0;
  const recommendationCount = agentRecommendations ? agentJobs.length : recommendedJobs.length;
  const activeRecommendationIndex = recommendationCount ? activeRecommendation % recommendationCount : 0;
  const visibleRecommendationIndexes = recommendationCount >= 3
    ? [(activeRecommendationIndex - 1 + recommendationCount) % recommendationCount, activeRecommendationIndex, (activeRecommendationIndex + 1) % recommendationCount]
    : Array.from({ length: recommendationCount }, (_, index) => index);

  return (
    <div className="space-y-6 pb-24 sm:pb-8">
      {/* 1. HOŞ GELDİN ALANI */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-brand-300 text-xs font-semibold border border-slate-700">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Yapay Zekâ Destekli Kariyer Özeti</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              Merhaba {user?.name || 'Aday'} 👋
            </h1>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              {user?.cvAnalysis?.score
                ? `Bugün kariyeriniz için yeni bir adım atmaya hazır mısınız? CV analiziniz güncel ve XAI bölüm bütünlüğü puanınız %${cvAnalysis.completionRate}.`
                : 'Hesabınız oluşturuldu. CV\'nizi yükleyerek yapay zeka analiz raporunuzu ve % uyum skorlarınızı saniyeler içinde hesaplayabilirsiniz.'}
            </p>
          </div>
          <div className="flex w-full items-center gap-3 sm:w-auto sm:shrink-0">
            <Link to="/seeker/cv-analysis" className="w-full sm:w-auto">
              <Button variant="primary" size="md" className="w-full justify-center sm:w-auto" leftIcon={<FileSearch className="w-4 h-4" />}>
                {user?.cvAnalysis?.score ? 'CV Analiz Raporu' : 'CV Yükle & Analiz Et'}
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {interviews.some(interview => interview.status === 'INVITED' || interview.status === 'IN_PROGRESS') && <Link to={`/seeker/interviews/${interviews.find(interview => interview.status === 'IN_PROGRESS')?.id || interviews.find(interview => interview.status === 'INVITED')?.id}`} className="block rounded-2xl border border-indigo-200 bg-indigo-50 p-5 hover:bg-indigo-100"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-indigo-700">Bekleyen aksiyon</p><h2 className="mt-1 font-bold text-indigo-950">Çevrimiçi mülakatınız hazır</h2><p className="mt-1 text-sm text-indigo-800">Davet edilen mülakatı başlatın veya kaldığınız yerden devam edin.</p></div><span className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Mülakata git →</span></div></Link>}

      {/* 2. CV DURUMU & AI SCORE CARD */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-3.5 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-600" />
            <h3 className="text-lg font-bold text-slate-900">CV Analiz Durumu</h3>
          </div>
          <Link to="/seeker/cv-analysis" className="text-xs font-bold text-brand-600 hover:underline flex items-center gap-1">
            Detaylı Raporu İncele <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Ring score card */}
          <div className="lg:col-span-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-around gap-3">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-slate-200"
                  strokeWidth="3.5"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-brand-600"
                  strokeDasharray={`${cvAnalysis.score || 0}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                  <span className="text-xl font-extrabold text-slate-900">{cvAnalysis.score || 0}</span>
                  <span className="text-[9px] text-slate-500 font-semibold uppercase">/ 100 Puan</span>
              </div>
            </div>
            <div className="space-y-1">
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block ${
                cvAnalysis.score > 80 ? 'text-emerald-600 bg-emerald-50' : cvAnalysis.score > 0 ? 'text-brand-600 bg-brand-50' : 'text-slate-500 bg-slate-100'
              }`}>
                {cvAnalysis.score > 80 ? 'Çok Güçlü CV' : cvAnalysis.score > 0 ? 'İyi CV' : 'Analiz Yapılmadı'}
              </span>
              <h4 className="text-sm font-bold text-slate-900">Genel CV Skoru</h4>
              <p className="text-xs text-slate-500">{cvAnalysis.lastAnalyzedAt}</p>
            </div>
          </div>

          {/* Quick Metrics Grid */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="min-w-0 p-3.5 sm:p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
              <span className="text-xs leading-tight font-semibold text-slate-500">Bölüm Bütünlüğü</span>
              <p className="text-lg font-extrabold text-slate-900">%{cvAnalysis.completionRate}</p>
              <p className="text-[11px] text-emerald-600">{cvAnalysis.score ? 'XAI CV Kalite Boyutu' : 'Analiz Bekleniyor'}</p>
            </div>

            <div className="min-w-0 p-3.5 sm:p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Tespit Becerileri</span>
              <p className="text-lg font-extrabold text-brand-600">{cvAnalysis.detectedSkillsCount} Beceri</p>
              <p className="text-[11px] text-slate-500">AI Tarafından Çıkarıldı</p>
            </div>

            <div className="min-w-0 p-3.5 sm:p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Eksik Beceriler</span>
              <p className="text-lg font-extrabold text-amber-600">{cvAnalysis.missingSkills.length} Beceri</p>
              <p className="text-[11px] text-amber-700 font-medium">{cvAnalysis.missingSkills.length > 0 ? 'Geliştirilmeli' : 'Yok'}</p>
            </div>

            <div className="min-w-0 p-3.5 sm:p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Aktif Başvuru</span>
              <p className="text-lg font-extrabold text-purple-600">{userApplications.length} Başvuru</p>
              <p className="text-[11px] text-slate-500">Takip Ediliyor</p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. EKSİK BECERİLER (SKILL GAP WIDGET) */}
      {cvAnalysis.missingSkills.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-500" />
              <div>
                <h3 className="text-lg font-bold text-slate-900">Geliştirmeniz Önerilen Beceriler (Skill Gap)</h3>
                <p className="text-xs text-slate-500">Hedeflediğiniz pozisyonlarda sık karşılaşılan ancak CV'nizde eksik görünen beceriler</p>
              </div>
            </div>
            <Link to="/seeker/cv-analysis">
              <Button variant="ghost" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                Tüm Analizi Gör
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cvAnalysis.missingSkills.map((skill, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-sm">{skill.name}</h4>
                  <Badge variant={skill.priority === 'Yüksek' ? 'danger' : 'warning'}>
                    {skill.priority} Öncelik
                  </Badge>
                </div>
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-900">{skill.demandInJobs} aktif ilan</strong> bu beceriyi arıyor.
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-amber-200/50 text-[11px] font-semibold text-brand-700">
                  <span className="flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> Eğitim Önerisi Var
                  </span>
                  <Link to="/seeker/cv-analysis" className="hover:underline">
                    İncele
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. SİZE UYGUN İŞLER (% UYUM SKORLARI) */}
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600">Kişiselleştirilmiş Eşleşmeler</span>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">CV'nize En Uygun Önerilen İlanlar</h2>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {recommendationCount > 1 && <><button type="button" aria-label="Önceki ilan" onClick={() => setActiveRecommendation(index => (index - 1 + recommendationCount) % recommendationCount)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-50">‹</button><button type="button" aria-label="Sonraki ilan" onClick={() => setActiveRecommendation(index => (index + 1) % recommendationCount)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 hover:bg-slate-50">›</button></>}
            <Link to="/seeker/agent" className="ml-1 text-sm font-semibold text-brand-700 hover:underline">Tümünü Gör →</Link>
          </div>
        </div>

        {secondaryError && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{secondaryError}</p>}
        {!cvAnalysis.isAnalyzed ? <div className="col-span-full flex flex-col items-start gap-4 rounded-3xl border border-brand-100 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-bold text-slate-900">Önerileri kişiselleştirelim</h3><p className="mt-1 text-sm text-slate-600">CV analizinizi tamamlayarak becerilerinize uygun ilanları görün.</p></div><Link to="/seeker/cv-analysis"><Button variant="primary">CV Yükle & Analiz Et</Button></Link></div> : recommendationCount > 0 ? <div className="relative w-full" onMouseEnter={() => setRecommendationsPaused(true)} onMouseLeave={() => setRecommendationsPaused(false)}>
          <div className="grid w-full grid-cols-1 items-stretch gap-4 md:grid-cols-3" aria-live="polite">
            {visibleRecommendationIndexes.map((index, slot) => {
              const offset = slot - (visibleRecommendationIndexes.length === 3 ? 1 : 0);
              const isAgentJob = agentRecommendations;
              const agentJob = isAgentJob ? agentJobs[index] : undefined;
              const fallbackJob = !isAgentJob ? recommendedJobs[index] : undefined;
              const title = agentJob?.title ?? fallbackJob?.title ?? '';
              const company = agentJob?.company ?? fallbackJob?.company ?? '';
              const location = agentJob?.location ?? fallbackJob?.location ?? '';
              const score = agentJob?.matchScore ?? fallbackJob?.matchScore ?? 0;
              const destination = agentJob?.jobUrl || `/jobs/${fallbackJob?.id}`;
              return <article key={`${isAgentJob ? 'agent' : 'job'}-${agentJob?.id ?? fallbackJob?.id}`} onClick={() => setActiveRecommendation(index)} className={`min-h-[140px] flex flex-col justify-between rounded-2xl border bg-white p-4 transition-[transform,opacity,box-shadow,border-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${offset === 0 ? 'order-first z-10 border-brand-300 bg-white opacity-100 shadow-xl ring-1 ring-brand-100 md:order-none md:scale-[1.04]' : 'hidden cursor-pointer border-slate-200 bg-white opacity-65 shadow-sm scale-[0.97] hover:opacity-90 md:flex'}`}>
                <div className="flex min-h-[140px] flex-col justify-between gap-3"><div><div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">{agentJob?.portal || 'Kariyer Ajanı Önerisi'}</span><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${score >= 80 ? 'bg-emerald-50 text-emerald-700' : score >= 55 ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>%{score} CV Uyumu</span></div><h3 className="mt-3 line-clamp-1 text-sm font-bold text-slate-900">{title}</h3><p className="mt-1 text-xs font-medium text-slate-600">{company}</p><p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">{location || 'Konum belirtilmemiş'}{agentJob?.matchReason ? ` · ${agentJob.matchReason}` : ''}</p></div><div className="flex justify-end"><a href={destination} target={agentJob ? '_blank' : undefined} rel={agentJob ? 'noreferrer' : undefined} onClick={event => event.stopPropagation()} className="rounded-xl bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700">{agentJob ? 'İlanı İncele ↗' : 'İncele / Başvur'}</a></div></div>
              </article>;
            })}
          </div>
          {recommendationCount > 1 && <div className="mt-3 flex justify-center gap-2">{Array.from({ length: recommendationCount }, (_, index) => <button key={index} type="button" aria-label={`İlan ${index + 1}`} onClick={() => setActiveRecommendation(index)} className={`h-2 rounded-full transition-all ${index === activeRecommendationIndex ? 'w-5 bg-brand-600' : 'w-2 bg-slate-300 hover:bg-slate-400'}`} />)}</div>}
        </div> : <p className="rounded-2xl bg-white p-6 text-sm text-slate-500">Henüz önerilecek aktif ilan bulunmuyor.</p>}
      </div>

      {/* 5. SON BAŞVURULARIM */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Son Başvurularım</h3>
            <p className="text-xs text-slate-500">Gönderdiğiniz başvuruların değerlendirme durumları</p>
          </div>
          <Link to="/seeker/applications" className="text-xs font-bold text-brand-600 hover:underline flex items-center gap-1">
            Tümünü Takip Et <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="divide-y divide-slate-100">
          {loading ? <p className="py-4 text-sm text-slate-500">Başvurular yükleniyor…</p> : loadError ? <p className="py-4 text-sm text-rose-600">{loadError}</p> : userApplications.length === 0 ? <p className="py-4 text-sm text-slate-500">Henüz bir iş ilanına başvurmadınız.</p> : userApplications.map((app) => (
            <div key={app.id} className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <CompanyAvatar name={app.companyName} logo={app.companyLogo} className="w-11 h-11 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-slate-900 text-sm truncate">{app.jobTitle}</h4>
                    {app.matchScore != null && <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded shrink-0 whitespace-nowrap">%{app.matchScore} Uyumlu</span>}
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5 truncate">
                    <span className="font-medium text-slate-700 truncate">{app.companyName}</span>
                    <span>•</span>
                    <span className="shrink-0">Tarih: {app.appliedAt}</span>
                  </p>
                </div>
              </div>
              <StatusBadge status={app.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
