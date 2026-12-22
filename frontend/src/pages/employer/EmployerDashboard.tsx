import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { mapBackendApplication, mapBackendJob } from '../../services/mappers';
import type { Application, Job } from '../../types';
import { Badge, StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ArrowRight, Briefcase, Calendar, CheckCircle2, Clock3, FileText, PlusCircle, Users } from 'lucide-react';

type InterviewSummary = { applicationId: string; status: string; score: number | null };
const candidateInitials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase('tr-TR') || 'A';

export const EmployerDashboard: React.FC = () => {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobsError, setJobsError] = useState('');
  const [applicationsError, setApplicationsError] = useState('');
  const [interviewsError, setInterviewsError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.jobs.getMine(), api.applications.getAll()]).then(async ([jobResult, appResult]) => {
      if (!active) return;
      const loadedJobs = jobResult.status === 'fulfilled' ? jobResult.value.map(mapBackendJob) : [];
      const loadedApps: Application[] = appResult.status === 'fulfilled' ? (appResult.value as any[]).map(mapBackendApplication) : [];
      if (jobResult.status === 'fulfilled') setJobs(loadedJobs); else setJobsError((jobResult.reason as any)?.message || 'İlanlar yüklenemedi.');
      if (appResult.status === 'fulfilled') setApplications(loadedApps); else setApplicationsError((appResult.reason as any)?.message || 'Başvurular yüklenemedi.');

      if (appResult.status === 'fulfilled' && loadedApps.length) {
        const interviewResults = await Promise.allSettled(loadedApps.slice(0, 20).map(async app => ({ applicationId: app.id, sessions: await api.applications.getInterviews(app.id) })));
        if (!active) return;
        const summaries = interviewResults.flatMap(result => result.status === 'fulfilled'
          ? result.value.sessions.slice(0, 1).map((session: any) => ({ applicationId: result.value.applicationId, status: session.status, score: session.employerScore ?? null }))
          : []);
        setInterviews(summaries);
        if (interviewResults.some(result => result.status === 'rejected')) setInterviewsError('Bazı mülakat durumları alınamadı; başvuru listesi kullanılabilir.');
      } else if (appResult.status === 'fulfilled') setInterviews([]);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const activeJobCount = jobs.filter(job => job.status === 'active').length;
  const underReview = applications.filter(app => app.status === 'Başvuruldu' || app.status === 'İnceleniyor');
  const interviewByApplication = useMemo(() => new Map(interviews.map(item => [item.applicationId, item])), [interviews]);
  const interviewCount = applications.filter(app => app.status === 'Mülakat' || ['INVITED', 'IN_PROGRESS', 'SUBMITTED'].includes(interviewByApplication.get(app.id)?.status || app.interviewStatus || '')).length;
  const acceptedCount = applications.filter(app => app.status === 'Kabul Edildi').length;
  const pendingEvaluation = applications.find(app => {
    const session = interviewByApplication.get(app.id);
    return session?.status === 'SUBMITTED' && session.score == null || app.interviewStatus === 'SUBMITTED' && app.interviewScore == null;
  });
  const pendingReview = underReview[0];
  const recentApplications = applications.slice(0, 6);

  const kpis = [
    { title: 'Aktif ilanlar', value: activeJobCount, detail: 'Yayında olan pozisyonlar', Icon: Briefcase, href: '/employer/jobs', tone: 'blue' },
    { title: 'Toplam başvuru', value: applications.length, detail: 'Aday havuzunuzdaki kayıtlar', Icon: FileText, href: '/employer/candidate-management', tone: 'slate' },
    { title: 'Değerlendirmede', value: underReview.length, detail: 'İnceleme bekleyen adaylar', Icon: Clock3, href: '/employer/candidate-management', tone: 'amber' },
    { title: 'Mülakat', value: interviewCount, detail: 'Online mülakat süreci', Icon: Calendar, href: '/employer/candidate-management', tone: 'indigo' },
    { title: 'Kabul', value: acceptedCount, detail: 'Olumlu sonuçlanan adaylar', Icon: CheckCircle2, href: '/employer/candidate-management', tone: 'emerald' }
  ] as const;
  const iconTone: Record<(typeof kpis)[number]['tone'], string> = { blue: 'bg-blue-50 text-blue-700', slate: 'bg-slate-100 text-slate-700', amber: 'bg-amber-50 text-amber-700', indigo: 'bg-indigo-50 text-indigo-700', emerald: 'bg-emerald-50 text-emerald-700' };

  return <div className="space-y-7">
    <header className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9">
      <div aria-hidden="true" className="absolute -right-12 -top-24 -z-10 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
      <div aria-hidden="true" className="absolute bottom-0 right-1/3 -z-10 h-32 w-64 rounded-full bg-indigo-400/10 blur-3xl" />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl"><span className="inline-flex rounded-full border border-blue-200/20 bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100">İşveren paneli</span><h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Merhaba, {user?.companyName || 'Şirketiniz'}</h1><p className="mt-2 text-sm leading-6 text-slate-300">İlanlarınızı yönetin, adayları değerlendirin ve işe alım sürecinizi tek yerden takip edin.</p></div>
        <div className="flex flex-wrap gap-2"><Link to="/employer/jobs/new"><Button className="!bg-blue-600 !text-white hover:!bg-blue-500" leftIcon={<PlusCircle className="h-4 w-4"/>}>Yeni İlan Oluştur</Button></Link><Link to="/employer/candidate-management"><Button variant="ghost" className="border border-white/15 !bg-white/10 !text-white hover:!bg-white/20" leftIcon={<Users className="h-4 w-4"/>}>Aday Yönetimi</Button></Link></div>
      </div>
    </header>

    {(pendingReview || pendingEvaluation) && <section aria-label="Aksiyon bekleyen süreçler" className="rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-3 sm:px-5"><div className="flex flex-wrap items-center gap-x-3 gap-y-2"><span className="text-xs font-bold uppercase tracking-wide text-blue-900">Aksiyon bekleyen süreçler</span>{pendingReview && <Link className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:border-blue-200 hover:text-blue-800" to={`/employer/candidate-management?jobId=${encodeURIComponent(pendingReview.jobId)}&applicationId=${encodeURIComponent(pendingReview.id)}`}>İnceleme bekleyen: {pendingReview.applicantName || 'Aday'} <ArrowRight className="h-3.5 w-3.5"/></Link>}{pendingEvaluation && <Link className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 shadow-sm hover:bg-amber-50" to={`/employer/candidate-management?jobId=${encodeURIComponent(pendingEvaluation.jobId)}&applicationId=${encodeURIComponent(pendingEvaluation.id)}`}>Mülakat puanı bekliyor: {pendingEvaluation.applicantName || 'Aday'} <ArrowRight className="h-3.5 w-3.5"/></Link>}</div></section>}

    {(jobsError || applicationsError || interviewsError) && <div role="status" className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">{jobsError && <p>{jobsError}</p>}{applicationsError && <p>{applicationsError}</p>}{interviewsError && <p>{interviewsError}</p>}</div>}

    <section aria-label="İşe alım metrikleri" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {loading ? Array.from({ length: 5 }, (_, index) => <div key={index} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="h-10 w-10 rounded-xl bg-slate-200"/><div className="mt-4 h-6 w-16 rounded bg-slate-200"/><div className="mt-2 h-4 w-28 rounded bg-slate-200"/><div className="mt-2 h-3 w-36 rounded bg-slate-100"/></div>) : kpis.map(({ title, value, detail, Icon, href, tone }) => <Link key={title} to={href} aria-label={`${title}: ${value}. ${detail}`}><Card hoverable className="group h-full cursor-pointer !p-4 hover:border-blue-300"><div className="flex items-start justify-between gap-3"><div className={`rounded-xl p-2.5 ${iconTone[tone]}`}><Icon className="h-4 w-4"/></div><ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-blue-600"/></div><p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">{value}</p><h2 className="mt-0.5 text-sm font-semibold text-slate-700">{title}</h2><p className="mt-1 text-xs text-slate-500">{detail}</p></Card></Link>)}
    </section>

    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="space-y-4 !p-5 sm:!p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4"><div><h2 className="font-semibold text-slate-900">İlanlarım</h2><p className="mt-0.5 text-xs text-slate-500">Aktif pozisyonlar ve aday ilgisi</p></div><Link className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900" to="/employer/jobs">Tüm ilanlar <ArrowRight className="h-3.5 w-3.5"/></Link></div>
        {loading ? <div className="space-y-3"><CardSkeleton/><CardSkeleton/></div> : jobs.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center"><Briefcase className="mx-auto h-6 w-6 text-slate-400"/><p className="mt-2 text-sm font-medium text-slate-700">Henüz ilanınız yok</p><Link to="/employer/jobs/new" className="mt-2 inline-block text-xs font-semibold text-blue-700">İlk ilanınızı oluşturun</Link></div> : <div className="divide-y divide-slate-100">{jobs.slice(0, 6).map(job => <Link key={job.id} to={`/employer/candidate-management?jobId=${encodeURIComponent(job.id)}`} className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50"><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-slate-900">{job.title}</h3><p className="mt-1 truncate text-xs text-slate-500">{job.location} · {job.workType}</p></div><div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5"><Badge variant="info">{job.applicantsCount} başvuru</Badge><Badge variant={job.status === 'active' ? 'success' : 'slate'}>{job.status === 'active' ? 'Aktif' : 'Kapalı'}</Badge></div></Link>)}</div>}
      </Card>

      <Card className="space-y-4 !p-5 sm:!p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4"><div><h2 className="font-semibold text-slate-900">Son başvurular</h2><p className="mt-0.5 text-xs text-slate-500">En yeni aday başvuruları ve durumları</p></div><Link className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900" to="/employer/applications">Tüm başvurular <ArrowRight className="h-3.5 w-3.5"/></Link></div>
        {loading ? <div className="space-y-3"><CardSkeleton/><CardSkeleton/></div> : recentApplications.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center"><Users className="mx-auto h-6 w-6 text-slate-400"/><p className="mt-2 text-sm font-medium text-slate-700">Henüz başvuru bulunmuyor</p><p className="mt-1 text-xs text-slate-500">Yayınlanan ilanlarınızdan gelen başvurular burada görünür.</p></div> : <div className="divide-y divide-slate-100">{recentApplications.map(app => <Link key={app.id} to={`/employer/candidate-management?jobId=${encodeURIComponent(app.jobId)}&applicationId=${encodeURIComponent(app.id)}`} className="flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50"><span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">{candidateInitials(app.applicantName || app.applicantEmail)}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-900">{app.applicantName || app.applicantEmail}</span><span className="mt-0.5 block truncate text-xs text-slate-500">{app.jobTitle}</span></span><StatusBadge status={app.status}/></Link>)}</div>}
      </Card>
    </section>
  </div>;
};
