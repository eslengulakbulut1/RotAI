import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowDownWideNarrow, ArrowUpWideNarrow, Check, CheckCircle2, Clock3, Filter, Loader2, RefreshCw, Search, ShieldCheck, Users, X, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { applicationStatusLabels, cvAnalysisStatusLabels, enumLabel, mapBackendJob } from '../../services/mappers';
import { Job, ScreeningCandidate, ScreeningPreview, ScreeningRecommendation, ScreeningSettings } from '../../types';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { useData } from '../../context/DataContext';
import { InterviewManagement } from '../../components/interviews/InterviewManagement';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';

type RecommendationFilter = 'ALL' | ScreeningRecommendation;
type ManagedCandidate = Omit<ScreeningCandidate, 'recommendation' | 'reason' | 'rankAmongQualified'> & {
  recommendation?: ScreeningRecommendation;
  reason?: string;
  rankAmongQualified?: number | null;
};

const PAGE_SIZE = 25;
const recommendationGroups: Array<{ key: ScreeningRecommendation; label: string; icon: React.ElementType; variant: 'success' | 'warning' | 'danger' | 'info' }> = [
  { key: 'INTERVIEW_RECOMMENDED', label: 'Mülakat önerisi', icon: CheckCircle2, variant: 'success' },
  { key: 'WAITLIST', label: 'Bekleme listesi', icon: Clock3, variant: 'warning' },
  { key: 'REJECTION_RECOMMENDED', label: 'Olumsuz önerisi', icon: XCircle, variant: 'danger' },
  { key: 'REVIEW_REQUIRED', label: 'İnceleme gerekli', icon: AlertTriangle, variant: 'info' }
];
const applicationStatuses = [
  { value: 'SUBMITTED', label: 'Başvuruldu' },
  { value: 'UNDER_REVIEW', label: 'İnceleniyor' },
  { value: 'INTERVIEW', label: applicationStatusLabels.INTERVIEW },
  { value: 'ACCEPTED', label: applicationStatusLabels.ACCEPTED },
  { value: 'REJECTED', label: 'Olumsuz' }
];

const statusLabel = (status: string) => applicationStatuses.find(item => item.value === status)?.label || status;
const recommendationLabel = (recommendation?: ScreeningRecommendation) => recommendationGroups.find(group => group.key === recommendation)?.label || 'Ön izleme bekliyor';
const candidateName = (candidate: ManagedCandidate) => `${candidate.profile?.firstName || ''} ${candidate.profile?.lastName || ''}`.trim() || candidate.email;

function fromScreening(candidate: ScreeningCandidate): ManagedCandidate {
  return candidate;
}

function fromMatchResult(candidate: any): ManagedCandidate {
  const analysis = candidate.analysis;
  return {
    applicationId: candidate.applicationId,
    userId: candidate.userId,
    email: candidate.email,
    profile: candidate.profile,
    applicationStatus: candidate.status,
    autoApplied: candidate.autoApplied === true,
    appliedAt: candidate.appliedAt,
    cvStatus: candidate.cvStatus,
    cvFileName: candidate.cvFileName || null,
    matchScore: typeof analysis?.score === 'number' ? analysis.score : null,
    matchedSkills: analysis?.matchedSkills || [],
    missingSkills: analysis?.missingSkills || analysis?.unverifiedSkills || [],
    categoryScores: analysis?.categoryScores || null
  };
}

const scoreSort = (items: ManagedCandidate[], direction: 'desc' | 'asc') => [...items].sort((a, b) => {
  if (a.matchScore == null && b.matchScore != null) return 1;
  if (a.matchScore != null && b.matchScore == null) return -1;
  if (a.matchScore != null && b.matchScore != null && a.matchScore !== b.matchScore) {
    return direction === 'desc' ? b.matchScore - a.matchScore : a.matchScore - b.matchScore;
  }
  const appliedDifference = new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime();
  return appliedDifference || a.applicationId.localeCompare(b.applicationId);
});

export const EmployerCandidateManagementPage: React.FC = () => {
  const { jobId: routeJobId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useData();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState('');
  const [jobsLoading, setJobsLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [settings, setSettings] = useState<ScreeningSettings | null>(null);
  const [minimumScoreInput, setMinimumScoreInput] = useState('');
  const [quotaInput, setQuotaInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<ScreeningPreview | null>(null);
  const [candidates, setCandidates] = useState<ManagedCandidate[]>([]);
  const [interviewSummaries, setInterviewSummaries] = useState<Record<string, { status: string; score: number | null }>>({});
  const [cvScores, setCvScores] = useState<Record<string, number | null>>({});
  const [previewStale, setPreviewStale] = useState(false);
  const [error, setError] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [recommendationFilter, setRecommendationFilter] = useState<RecommendationFilter>('ALL');
  const [nameSearch, setNameSearch] = useState('');
  const [positionSearch, setPositionSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [skillSearch, setSkillSearch] = useState('');
  const [applicationStatusFilter, setApplicationStatusFilter] = useState('');
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedCandidate, setSelectedCandidate] = useState<ManagedCandidate | null>(null);
  const [applicationDetail, setApplicationDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailTab, setDetailTab] = useState<'cv' | 'interview' | 'application'>('cv');
  const [statusSaving, setStatusSaving] = useState(false);

  useEffect(() => {
    if (!jobId) { setInterviewSummaries({}); return; }
    let active = true;
    api.applications.getAll().then((items: any[]) => {
      if (!active) return;
      const next: Record<string, { status: string; score: number | null }> = {};
      const cvScoreMap: Record<string, number | null> = {};
      for (const item of items) if (item.jobId === jobId) {
        if (item.interviewSessions?.[0]) next[item.id] = { status: item.interviewSessions[0].status, score: item.interviewSessions[0].employerScore ?? null };
        cvScoreMap[item.id] = item.user?.cvs?.[0]?.overallScore ?? null;
      }
      setInterviewSummaries(next);
      setCvScores(cvScoreMap);
    }).catch((requestError: any) => { if (active) showToast(requestError.message || 'Mülakat durumları alınamadı.', 'error'); });
    return () => { active = false; };
  }, [jobId]);

  useEffect(() => {
    let active = true;
    api.jobs.getMine().then((raw: any[]) => {
      if (!active) return;
      const ownJobs = raw.map(mapBackendJob);
      setJobs(ownJobs);
      const requestedId = routeJobId || searchParams.get('jobId') || '';
      const initialId = ownJobs.some(job => job.id === requestedId) ? requestedId : ownJobs[0]?.id || '';
      setJobId(initialId);
      if (initialId && initialId !== searchParams.get('jobId')) setSearchParams({ jobId: initialId }, { replace: true });
    }).catch((requestError: any) => {
      if (active) setError(requestError.message || 'İlanlar yüklenemedi.');
    }).finally(() => { if (active) setJobsLoading(false); });
    return () => { active = false; };
  }, [routeJobId, searchParams, setSearchParams]);

  useEffect(() => {
    if (!jobId) {
      setSettings(null); setPreview(null); setCandidates([]); setPreviewStale(false); setDataLoading(false);
      return;
    }
    let active = true;
    setDataLoading(true);
    setSettings(null); setPreview(null); setCandidates([]); setPreviewStale(false);
    setError(''); setPreviewError(''); setRecommendationFilter('ALL'); setPage(1);
    setNameSearch(''); setPositionSearch(''); setCityFilter(''); setSkillSearch(''); setApplicationStatusFilter('');

    Promise.allSettled([api.screening.getSettings(jobId), api.screening.getCandidates(jobId)]).then(async ([settingsResult, previewResult]) => {
      if (!active) return;
      if (settingsResult.status === 'fulfilled') {
        const saved = settingsResult.value as ScreeningSettings;
        setSettings(saved);
        setMinimumScoreInput(String(saved.minimumMatchScore));
        setQuotaInput(String(saved.technicalInterviewQuota));
      } else {
        setError((settingsResult.reason as any)?.message || 'Ön eleme ayarları alınamadı.');
      }

      if (previewResult.status === 'fulfilled') {
        const currentPreview = previewResult.value as ScreeningPreview;
        setPreview(currentPreview);
        setCandidates(currentPreview.candidates.map(fromScreening));
        return;
      }

      if ((previewResult.reason as any)?.status === 409) {
        setPreviewStale(true);
        try {
          const matchingCandidates = await api.matches.getEmployerCandidates(jobId);
          if (active) setCandidates((matchingCandidates as any[]).map(fromMatchResult));
        } catch (requestError: any) {
          if (active) setError(requestError.message || 'İlana başvuran adaylar yüklenemedi.');
        }
      } else {
        setPreviewError((previewResult.reason as any)?.message || 'Ön eleme sonuçları yüklenemedi.');
        try {
          const matchingCandidates = await api.matches.getEmployerCandidates(jobId);
          if (active) setCandidates((matchingCandidates as any[]).map(fromMatchResult));
        } catch (requestError: any) {
          if (active) setError(requestError.message || 'Aday listesi yüklenemedi.');
        }
      }
    }).finally(() => { if (active) setDataLoading(false); });
    return () => { active = false; };
  }, [jobId]);

  const selectedApplicationId = selectedCandidate?.applicationId;
  const requestedApplicationId = searchParams.get('applicationId');
  useEffect(() => {
    if (!requestedApplicationId || !candidates.length) return;
    const candidate = candidates.find(item => item.applicationId === requestedApplicationId);
    if (candidate) { setSelectedCandidate(candidate); setDetailTab('cv'); }
  }, [requestedApplicationId, candidates]);

  useEffect(() => {
    if (!selectedCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelectedCandidate(null); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [Boolean(selectedCandidate)]);

  useEffect(() => {
    if (!selectedApplicationId) { setApplicationDetail(null); return; }
    let active = true;
    setDetailLoading(true); setDetailError(''); setApplicationDetail(null);
    api.applications.getById(selectedApplicationId).then((result: any) => {
      if (active) setApplicationDetail(result);
    }).catch((requestError: any) => {
      if (active) setDetailError(requestError.message || 'Aday detayı yüklenemedi.');
    }).finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selectedApplicationId]);

  const selectedJob = jobs.find(job => job.id === jobId);
  const minimumScore = Number(minimumScoreInput);
  const quota = Number(quotaInput);
  const settingsDirty = !!settings && (minimumScoreInput === '' || quotaInput === '' || minimumScore !== settings.minimumMatchScore || quota !== settings.technicalInterviewQuota);
  const settingsValid = minimumScoreInput !== '' && quotaInput !== '' && Number.isInteger(minimumScore) && minimumScore >= 0 && minimumScore <= 100
    && Number.isInteger(quota) && quota >= 0 && quota <= 500;
  const currentRecommendations = !!preview && !previewStale && !settingsDirty;
  const cities = useMemo(() => [...new Set(candidates.map(candidate => candidate.profile?.location?.trim()).filter((value): value is string => !!value))].sort((a, b) => a.localeCompare(b, 'tr')), [candidates]);

  const filteredCandidates = useMemo(() => {
    const nameTerm = nameSearch.trim().toLocaleLowerCase('tr-TR');
    const positionTerm = positionSearch.trim().toLocaleLowerCase('tr-TR');
    const skillTerm = skillSearch.trim().toLocaleLowerCase('tr-TR');
    const filtered = candidates.filter(candidate => {
      const name = candidateName(candidate).toLocaleLowerCase('tr-TR');
      const title = (candidate.profile?.title || '').toLocaleLowerCase('tr-TR');
      const city = (candidate.profile?.location || '').trim();
      const skills = [...candidate.matchedSkills, ...candidate.missingSkills].map(skill => skill.name).join(' ').toLocaleLowerCase('tr-TR');
      return (!nameTerm || name.includes(nameTerm))
        && (!positionTerm || title.includes(positionTerm))
        && (!cityFilter || city === cityFilter)
        && (!skillTerm || skills.includes(skillTerm))
        && (!applicationStatusFilter || candidate.applicationStatus === applicationStatusFilter)
        && (recommendationFilter === 'ALL' || (currentRecommendations && candidate.recommendation === recommendationFilter));
    });
    return scoreSort(filtered, sortDirection);
  }, [candidates, nameSearch, positionSearch, cityFilter, skillSearch, applicationStatusFilter, recommendationFilter, currentRecommendations, sortDirection]);

  const recommendationCount = (recommendation: ScreeningRecommendation) => currentRecommendations ? candidates.filter(candidate => candidate.recommendation === recommendation).length : null;
  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / PAGE_SIZE));
  const visibleCandidates = filteredCandidates.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const changeJob = (nextJobId: string) => {
    setJobId(nextJobId);
    setSearchParams(nextJobId ? { jobId: nextJobId } : {}, { replace: true });
  };

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!jobId || !settingsValid || savingSettings) return;
    setSavingSettings(true); setError('');
    const changed = !settings || minimumScore !== settings.minimumMatchScore || quota !== settings.technicalInterviewQuota;
    try {
      const saved = await api.screening.updateSettings(jobId, { minimumMatchScore: minimumScore, technicalInterviewQuota: quota }) as ScreeningSettings;
      setSettings(saved); setMinimumScoreInput(String(saved.minimumMatchScore)); setQuotaInput(String(saved.technicalInterviewQuota));
      if (changed) {
        setPreview(null); setPreviewStale(true);
        setCandidates(current => current.map(candidate => ({ ...candidate, recommendation: undefined, reason: undefined })));
      }
      showToast('İlan ön eleme ayarları kaydedildi.', 'success');
    } catch (requestError: any) {
      setError(requestError.message || 'Ön eleme ayarları kaydedilemedi.');
    } finally { setSavingSettings(false); }
  };

  const createPreview = async () => {
    if (!jobId || !settings || !settingsValid || settingsDirty || previewLoading) return;
    setPreviewLoading(true); setPreviewError(''); setError('');
    try {
      const currentPreview = await api.screening.createPreview(jobId) as ScreeningPreview;
      setPreview(currentPreview); setCandidates(currentPreview.candidates.map(fromScreening)); setPreviewStale(false); setRecommendationFilter('ALL'); setPage(1);
      showToast('Aday ön eleme önerileri güncellendi. Başvuru durumları değiştirilmedi.', 'success');
    } catch (requestError: any) {
      setPreviewError(requestError.message || 'Ön izleme oluşturulamadı.');
    } finally { setPreviewLoading(false); }
  };

  const checkFreshness = async () => {
    if (!jobId || !preview || previewLoading) return;
    setPreviewLoading(true); setPreviewError('');
    try {
      const currentPreview = await api.screening.getCandidates(jobId) as ScreeningPreview;
      setPreview(currentPreview); setCandidates(currentPreview.candidates.map(fromScreening)); setPreviewStale(false);
    } catch (requestError: any) {
      if (requestError.status === 409) {
        setPreview(null); setPreviewStale(true);
        try {
          const matchingCandidates = await api.matches.getEmployerCandidates(jobId);
          setCandidates((matchingCandidates as any[]).map(fromMatchResult));
        } catch (matchError: any) { setError(matchError.message || 'Güncel aday verileri alınamadı.'); }
      } else setPreviewError(requestError.message || 'Ön izleme güncelliği kontrol edilemedi.');
    } finally { setPreviewLoading(false); }
  };

  const updateCandidateStatus = async (candidate: ManagedCandidate, status: 'INTERVIEW' | 'ACCEPTED' | 'REJECTED') => {
    if (statusSaving) return;
    if (status === 'REJECTED' && !window.confirm(`${candidateName(candidate)} adlı aday için olumsuz karar verilsin mi? Adaya bildirim gönderilecek.`)) return;
    setStatusSaving(true);
    try {
      await api.applications.updateStatus(candidate.applicationId, status);
      setCandidates(current => current.map(item => item.applicationId === candidate.applicationId ? { ...item, applicationStatus: status } : item));
      setSelectedCandidate(current => current?.applicationId === candidate.applicationId ? { ...current, applicationStatus: status } : current);
      showToast(status === 'INTERVIEW' ? 'Aday mülakat aşamasına alındı.' : status === 'ACCEPTED' ? 'Aday kabul edildi.' : 'Başvuru olumsuz sonuçlandırıldı.', 'success');
    } catch (requestError: any) {
      showToast(requestError.message || 'Başvuru durumu güncellenemedi.', 'error');
    } finally { setStatusSaving(false); }
  };

  useEffect(() => { setPage(1); }, [recommendationFilter, nameSearch, positionSearch, cityFilter, skillSearch, applicationStatusFilter, sortDirection]);

  const cv = applicationDetail?.user?.cvs?.[0];
  const analysis = cv?.aiAnalyses?.[0];

  return <div className="space-y-4">
    <header className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div><span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600"><Users className="h-4 w-4"/> İşveren çalışma alanı</span><h1 className="mt-1 text-3xl font-extrabold text-slate-900">Aday Yönetimi</h1><p className="mt-1 text-sm text-slate-500">İlan başvurularını, CV bilgilerini ve ön eleme önerilerini tek yerde inceleyin.</p></div>
      {preview && currentRecommendations && <p className="text-xs text-slate-500">Ön izleme · {new Date(preview.createdAt).toLocaleString('tr-TR')} · Algoritma v{preview.algorithmVersion}</p>}
    </header>

    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
    {jobsLoading ? <div role="status" className="rounded-2xl border bg-white p-5 text-sm text-slate-500">İlanlar yükleniyor…</div> : jobs.length === 0 ? <EmptyState icon={Users} title="İlan bulunamadı" description="Adayları görüntülemek için önce şirketinize ait bir ilan oluşturun." /> : <>
      <form onSubmit={saveSettings} className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <label className="min-w-[190px] flex-[1.4] text-[11px] font-semibold text-slate-500">İlan
            <select value={jobId} onChange={event => changeJob(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100">
              {jobs.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}
            </select>
          </label>
          <label className="w-32 text-[11px] font-semibold text-slate-500">Min. uyum puanı
              <input type="number" min={0} max={100} step={1} value={minimumScoreInput} onChange={event => setMinimumScoreInput(event.target.value)} disabled={dataLoading || savingSettings || !settings} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none" />
            </label>
          <label className="w-32 text-[11px] font-semibold text-slate-500">Mülakat kontenjanı
              <input type="number" min={0} max={500} step={1} value={quotaInput} onChange={event => setQuotaInput(event.target.value)} disabled={dataLoading || savingSettings || !settings} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none" />
            </label>
          <Button type="submit" variant="outline" size="sm" isLoading={savingSettings} disabled={!settings || !settingsDirty || !settingsValid}>Kaydet</Button>
          <Button type="button" size="sm" leftIcon={<RefreshCw className="h-3.5 w-3.5"/>} isLoading={previewLoading} disabled={!settings || settingsDirty || !settingsValid || previewLoading} onClick={() => void createPreview()}>{preview ? 'Ön İzlemeyi Yenile' : 'Ön İzleme Oluştur'}</Button>
          {selectedJob && <span className="ml-auto pb-2 text-[11px] text-slate-500">{selectedJob.location} · {selectedJob.applicantsCount} başvuru</span>}
          {settingsDirty && <span className="pb-2 text-[11px] font-medium text-amber-700">Kaydedilmemiş değişiklik</span>}
      </form>

      {previewStale && <div role="status" className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] text-amber-800"><AlertTriangle className="h-3.5 w-3.5"/>Ön eleme önerisi güncel değil</div>}
      {previewError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{previewError}</div>}

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500"><span className="font-semibold text-slate-700">{dataLoading ? '…' : candidates.length} aday</span>{recommendationGroups.map(group => { const count = recommendationCount(group.key); return <span key={group.key} className="rounded-full bg-slate-100 px-2.5 py-1">{group.label}: {count ?? '—'}</span>; })}</div>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div><h2 className="text-lg font-bold text-slate-900">İlana başvuran adaylar</h2><p className="mt-0.5 text-xs text-slate-500">Liste seçili ilana özeldir. Puanı hesaplanamayan adaylar ayrı tutulur ve sıfır puan gösterilmez.</p></div>
          {preview && <Button variant="ghost" size="sm" isLoading={previewLoading} onClick={() => void checkFreshness()}>Güncelliği kontrol et</Button>}
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Ön eleme hızlı filtreleri">
          <button type="button" onClick={() => setRecommendationFilter('ALL')} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${recommendationFilter === 'ALL' ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>Tüm adaylar <span className="ml-1 opacity-75">{candidates.length}</span></button>
          {recommendationGroups.map(group => <button key={group.key} type="button" onClick={() => setRecommendationFilter(group.key)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${recommendationFilter === group.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{group.label} <span className="ml-1 opacity-75">{recommendationCount(group.key) ?? '—'}</span></button>)}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
          <label className="relative xl:col-span-2"><span className="sr-only">Ad soyad ara</span><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/><input value={nameSearch} onChange={event => setNameSearch(event.target.value)} placeholder="Ad soyad ara" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"/></label>
          <label><span className="sr-only">Meslek ara</span><input value={positionSearch} onChange={event => setPositionSearch(event.target.value)} placeholder="Meslek / pozisyon" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label>
          <label><span className="sr-only">Şehir filtrele</span><select value={cityFilter} onChange={event => setCityFilter(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Tüm şehirler</option>{cities.map(city => <option key={city} value={city}>{city}</option>)}</select></label>
          <label><span className="sr-only">Teknik beceri ara</span><input value={skillSearch} onChange={event => setSkillSearch(event.target.value)} placeholder="Teknik beceri" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label>
          <label><span className="sr-only">Başvuru durumuna göre filtrele</span><select value={applicationStatusFilter} onChange={event => setApplicationStatusFilter(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Tüm başvuru durumları</option>{applicationStatuses.map(status => <option key={status.value} value={status.value}>{status.label}</option>)}</select></label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500"><Filter className="h-3.5 w-3.5"/> {filteredCandidates.length} aday</p>
          <Button variant="outline" size="sm" leftIcon={sortDirection === 'desc' ? <ArrowDownWideNarrow className="h-4 w-4"/> : <ArrowUpWideNarrow className="h-4 w-4"/>} onClick={() => setSortDirection(value => value === 'desc' ? 'asc' : 'desc')}>Puan {sortDirection === 'desc' ? 'yüksekten düşüğe' : 'düşükten yükseğe'}</Button>
        </div>

        {dataLoading ? <div role="status" aria-label="Adaylar yükleniyor"><TableSkeleton /></div>
          : candidates.length === 0 ? <EmptyState icon={Users} title="Bu ilana başvuru yok" description="Başvurular geldiğinde adaylar burada listelenir." />
            : filteredCandidates.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center"><p className="font-semibold text-slate-700">Filtrelerle eşleşen aday yok</p><p className="mt-1 text-sm text-slate-500">Arama veya filtreleri temizleyip tekrar deneyin.</p></div>
              : <>
                <div className="space-y-2 lg:hidden">{visibleCandidates.map(candidate => <article key={candidate.applicationId} tabIndex={0} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedCandidate(candidate); setDetailTab('cv'); } }} onClick={() => { setSelectedCandidate(candidate); setDetailTab('cv'); }} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-slate-900">{candidateName(candidate)}</h3>{candidate.autoApplied && <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">Otomatik Başvuru</span>}<p className="mt-0.5 truncate text-xs text-slate-500">{candidate.profile?.title || 'Pozisyon belirtilmedi'} · {candidate.profile?.location || 'Şehir belirtilmedi'}</p><div className="mt-1 flex flex-wrap gap-1">{candidate.matchedSkills.slice(0,2).map(skill => <span key={`m-${skill.name}`} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700">✓ {skill.name}</span>)}{candidate.missingSkills.slice(0,2).map(skill => <span key={`x-${skill.name}`} className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] text-amber-700">− {skill.name}</span>)}{candidate.matchedSkills.length + candidate.missingSkills.length > 4 && <span className="text-[10px] text-slate-500">+{candidate.matchedSkills.length + candidate.missingSkills.length - 4}</span>}</div><p className="mt-0.5 text-[10px] text-slate-500">Başvuru: {new Date(candidate.appliedAt).toLocaleDateString('tr-TR')}</p></div><button type="button" aria-label="Adayı incele" onClick={event => { event.stopPropagation(); setSelectedCandidate(candidate); setDetailTab('cv'); }} className="shrink-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700">İncele</button></div><div className="mt-3 flex flex-wrap items-center gap-1.5"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold">CV: {cvScores[candidate.applicationId] ?? '—'}</span><span className="rounded-full bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700">Uyum: {candidate.matchScore == null ? '—' : `%${candidate.matchScore}`}</span><Badge className="max-w-full whitespace-normal" variant={candidate.applicationStatus === 'ACCEPTED' ? 'success' : candidate.applicationStatus === 'REJECTED' ? 'danger' : candidate.applicationStatus === 'INTERVIEW' ? 'purple' : 'slate'}>{statusLabel(candidate.applicationStatus)}</Badge>{interviewSummaries[candidate.applicationId] ? <Badge className="max-w-full whitespace-normal" variant={interviewSummaries[candidate.applicationId].score != null ? 'success' : interviewSummaries[candidate.applicationId].status === 'SUBMITTED' ? 'warning' : 'purple'}>{interviewSummaries[candidate.applicationId].score != null ? `Mülakat: ${interviewSummaries[candidate.applicationId].score}/100` : interviewSummaries[candidate.applicationId].status === 'SUBMITTED' ? 'Tamamlandı · Puanla' : enumLabel({ INVITED: 'Bekleniyor', IN_PROGRESS: 'Devam ediyor', EXPIRED: 'Süresi doldu', CANCELLED: 'İptal edildi' }, interviewSummaries[candidate.applicationId].status, 'Durum güncellendi')}</Badge> : <span className="text-[10px] text-slate-500">Gönderilmedi</span>}</div><div className="mt-3 flex items-center justify-between gap-2"><span className="text-[10px] text-emerald-700">{enumLabel(cvAnalysisStatusLabels, candidate.cvStatus, 'Analiz durumu bilinmiyor')}</span><div className="flex gap-1.5"><button type="button" aria-label="Adayı onayla" title="Onayla" disabled={statusSaving || candidate.applicationStatus === 'ACCEPTED'} onClick={event => { event.stopPropagation(); void updateCandidateStatus(candidate, 'ACCEPTED'); }} className="rounded-lg bg-emerald-50 p-2 text-emerald-700 disabled:opacity-40">{statusSaving ? <Loader2 className="h-4 w-4 animate-spin"/> : <Check className="h-4 w-4"/>}</button><button type="button" aria-label="Adayı reddet" title="Reddet" disabled={statusSaving || candidate.applicationStatus === 'REJECTED'} onClick={event => { event.stopPropagation(); void updateCandidateStatus(candidate, 'REJECTED'); }} className="rounded-lg bg-rose-50 p-2 text-rose-700 disabled:opacity-40">{statusSaving ? <Loader2 className="h-4 w-4 animate-spin"/> : <X className="h-4 w-4"/>}</button></div></div></article>)}</div>
                <div className="hidden overflow-hidden rounded-xl border border-slate-200 lg:block">
                <table className="w-full table-fixed text-left text-xs">
                  <colgroup><col className="w-[25%]"/><col className="w-[16%]"/><col className="w-[13%]"/><col className="w-[13%]"/><col className="w-[18%]"/><col className="w-[15%]"/></colgroup>
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-2 py-3 sm:px-3">Aday</th><th className="px-2 py-3 sm:px-3">Skorlar</th><th className="px-2 py-3 sm:px-3">Ön eleme</th><th className="px-2 py-3 sm:px-3">Süreç durumu</th><th className="px-2 py-3 sm:px-3">Mülakat</th><th className="sticky right-0 z-10 bg-slate-50 px-2 py-3 text-right sm:px-3">Hızlı işlemler</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{visibleCandidates.map(candidate => <tr key={candidate.applicationId} tabIndex={0} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); setSelectedCandidate(candidate); setDetailTab('cv'); } }} onClick={() => { setSelectedCandidate(candidate); setDetailTab('cv'); }} className="cursor-pointer align-middle hover:bg-slate-50/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-600">
                    <td className="px-2 py-3 sm:px-3"><p className="truncate font-semibold text-slate-900">{candidateName(candidate)}</p>{candidate.autoApplied && <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">Otomatik Başvuru</span>}<p className="mt-0.5 truncate text-[10px] text-slate-500">{candidate.profile?.title || 'Pozisyon belirtilmedi'}</p><p className="mt-0.5 truncate text-[10px] text-slate-500">{candidate.profile?.location || 'Şehir belirtilmedi'} · {new Date(candidate.appliedAt).toLocaleDateString('tr-TR')}</p></td>
                    <td className="px-2 py-3 sm:px-3"><div className="flex flex-wrap gap-1"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-700">CV: {cvScores[candidate.applicationId] ?? '—'}</span><span className="rounded-full bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700">Uyum: {candidate.matchScore == null ? '—' : `%${candidate.matchScore}`}</span></div><span className={`mt-1 inline-block text-[9px] ${candidate.cvStatus === 'COMPLETED' ? 'text-emerald-700' : 'text-slate-500'}`}>{enumLabel(cvAnalysisStatusLabels, candidate.cvStatus, 'Analiz durumu bilinmiyor')}</span></td>
                    <td className="px-2 py-3 sm:px-3">{currentRecommendations && candidate.recommendation ? <Badge variant={recommendationGroups.find(group => group.key === candidate.recommendation)?.variant || 'info'}>{recommendationLabel(candidate.recommendation)}</Badge> : <span className="text-slate-400">—</span>}</td>
                    <td className="px-2 py-3 sm:px-3"><Badge className="max-w-full whitespace-normal leading-tight" variant={candidate.applicationStatus === 'ACCEPTED' ? 'success' : candidate.applicationStatus === 'REJECTED' ? 'danger' : candidate.applicationStatus === 'INTERVIEW' ? 'purple' : 'slate'}>{statusLabel(candidate.applicationStatus)}</Badge></td>
                    <td className="px-2 py-3 sm:px-3">{interviewSummaries[candidate.applicationId] ? <Badge className="max-w-full whitespace-normal leading-tight" variant={interviewSummaries[candidate.applicationId].score != null ? 'success' : interviewSummaries[candidate.applicationId].status === 'SUBMITTED' ? 'warning' : 'purple'}>{interviewSummaries[candidate.applicationId].score != null ? `Mülakat: ${interviewSummaries[candidate.applicationId].score}/100` : interviewSummaries[candidate.applicationId].status === 'SUBMITTED' ? 'Tamamlandı · Puanla' : enumLabel({ INVITED: 'Bekleniyor', IN_PROGRESS: 'Devam ediyor', EXPIRED: 'Süresi doldu', CANCELLED: 'İptal edildi' }, interviewSummaries[candidate.applicationId].status, 'Durum güncellendi')}</Badge> : <span className="text-[10px] text-slate-400">Gönderilmedi</span>}</td>
                    <td className="sticky right-0 bg-white px-1.5 py-2 text-right shadow-[-8px_0_12px_-12px_rgba(15,23,42,0.5)] sm:px-2" onClick={event => event.stopPropagation()}><div className="flex items-center justify-end gap-1"><button type="button" onClick={() => { setSelectedCandidate(candidate); setDetailTab('cv'); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50">İncele</button><button type="button" aria-label="Adayı onayla" title="Onayla" disabled={statusSaving || candidate.applicationStatus === 'ACCEPTED'} onClick={() => void updateCandidateStatus(candidate, 'ACCEPTED')} className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"><Check className="h-4 w-4"/></button><button type="button" aria-label="Adayı reddet" title="Reddet" disabled={statusSaving || candidate.applicationStatus === 'REJECTED'} onClick={() => void updateCandidateStatus(candidate, 'REJECTED')} className="rounded-lg bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-40"><X className="h-4 w-4"/></button></div></td>
                  </tr>)}</tbody>
                </table>
                <div className="flex items-center justify-between border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
                  <span>{filteredCandidates.length === 0 ? '0' : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filteredCandidates.length)}`} / {filteredCandidates.length}</span>
                  <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Önceki</Button><span className="self-center">{page} / {totalPages}</span><Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(value => Math.min(totalPages, value + 1))}>Sonraki</Button></div>
                </div>
                </div>
              </>}
      </section>
    </>}

    {selectedCandidate && <div className="fixed inset-0 z-[70] flex items-center justify-end bg-slate-950/40" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedCandidate(null); }}>
      <aside role="dialog" aria-modal="true" aria-labelledby="candidate-drawer-title" className="ml-auto flex h-[92vh] max-h-[85vh] w-full max-w-3xl flex-col rounded-l-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600">Aday değerlendirme</p><h2 id="candidate-drawer-title" className="mt-1 truncate text-xl font-bold text-slate-900">{candidateName(selectedCandidate)}</h2><p className="mt-1 truncate text-xs text-slate-500">{selectedCandidate.profile?.title || 'Pozisyon belirtilmedi'} · {selectedCandidate.cvFileName || 'CV dosyası yok'}</p></div><button type="button" aria-label="Detay panelini kapat" onClick={() => setSelectedCandidate(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5"/></button></header>
        <nav className="flex gap-1 border-b border-slate-200 px-4 sm:px-7" aria-label="Aday detay sekmeleri">
          {[['cv', 'CV & İlan Uyumu'], ['interview', 'Online Mülakat'], ['application', 'Başvuru & Profil']].map(([key, label]) => <button key={key} type="button" onClick={() => setDetailTab(key as typeof detailTab)} className={`border-b-2 px-3 py-3 text-xs font-semibold sm:text-sm ${detailTab === key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{label}</button>)}
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {(detailLoading || detailError) && <div role={detailError ? 'alert' : 'status'} className={`mb-4 rounded-xl p-3 text-sm ${detailError ? 'bg-rose-50 text-rose-700' : 'bg-slate-50 text-slate-500'}`}>{detailLoading ? 'Aday detayları yükleniyor…' : detailError}</div>}
          {detailTab === 'cv' && <div className="space-y-5">
            <section className="rounded-2xl bg-slate-50 p-4"><div className="flex flex-wrap gap-2"><Badge variant="brand">{selectedCandidate.matchScore == null ? 'İlan uyumu puanlanamadı' : `İlan uyumu %${selectedCandidate.matchScore}`}</Badge><Badge variant={selectedCandidate.cvStatus === 'COMPLETED' ? 'success' : 'warning'}>{selectedCandidate.cvStatus === 'COMPLETED' ? 'Analiz Tamam' : 'CV analizi bekleniyor'}</Badge>{cvScores[selectedCandidate.applicationId] != null && <Badge variant="slate">CV: {cvScores[selectedCandidate.applicationId]}/100</Badge>}</div><p className="mt-3 text-sm leading-6 text-slate-700">{analysis?.summary || applicationDetail?.user?.profile?.bio || 'CV veya profil özeti bulunmuyor.'}</p></section>
            <section><h3 className="mb-2 text-sm font-bold text-slate-900">İlanla eşleşen beceriler ve kanıtlar</h3>{selectedCandidate.matchedSkills.length ? <div className="space-y-2">{selectedCandidate.matchedSkills.map((skill, index) => <div key={`${skill.name}-${index}`} className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3"><p className="text-sm font-semibold text-emerald-900">{skill.name}</p>{skill.evidenceSources?.map((item, sourceIndex) => <p key={`${item.source}-${sourceIndex}`} className="mt-1 text-xs leading-5 text-slate-700">{item.title ? `${item.title}: ` : ''}{item.evidence}</p>)}{skill.cvEvidence && !skill.evidenceSources?.length && <p className="mt-1 text-xs text-slate-700">{skill.cvEvidence}</p>}</div>)}</div> : <p className="text-sm text-slate-500">Eşleşen beceri kanıtı yok.</p>}</section>
            <section><h3 className="mb-2 text-sm font-bold text-slate-900">Eksik veya doğrulanamayan beceriler</h3>{selectedCandidate.missingSkills.length ? <div className="flex flex-wrap gap-2">{selectedCandidate.missingSkills.map((skill, index) => <Badge key={`${skill.name}-${index}`} variant="warning">{skill.name}{skill.importance ? ` · ${enumLabel({ HIGH: 'Yüksek Öncelik', MEDIUM: 'Orta Öncelik', LOW: 'Düşük Öncelik' }, skill.importance)}` : ''}</Badge>)}</div> : <p className="text-sm text-slate-500">Eksik beceri görünmüyor.</p>}</section>
            <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Teknik beceri', selectedCandidate.categoryScores?.technicalSkills], ['Deneyim', selectedCandidate.categoryScores?.experience], ['Eğitim', selectedCandidate.categoryScores?.education], ['Proje / sertifika', selectedCandidate.categoryScores?.projectsAndCertificates]].map(([label, score]) => <div key={String(label)} className="rounded-xl border border-slate-200 p-3 text-xs text-slate-500">{label}<strong className="mt-1 block text-sm text-slate-900">{score == null ? '—' : `%${score}`}</strong></div>)}</section>
            {currentRecommendations && selectedCandidate.reason && <p className="rounded-xl border border-slate-200 p-3 text-sm text-slate-700">Ön eleme notu: {selectedCandidate.reason}</p>}
          </div>}
          {detailTab === 'interview' && <div className="space-y-4">{!detailLoading && !detailError && <InterviewManagement applicationId={selectedCandidate.applicationId} applicationStatus={selectedCandidate.applicationStatus} hideDecisionActions onSessionsChange={sessions => { const latest = sessions[0]; if (latest) setInterviewSummaries(current => ({ ...current, [selectedCandidate.applicationId]: { status: latest.status, score: latest.employerScore ?? null } })); }} />}</div>}
          {detailTab === 'application' && <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 p-4"><h3 className="text-sm font-bold text-slate-900">İletişim ve profil</h3><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-slate-500">E-posta</dt><dd className="mt-0.5 break-all text-slate-800">{applicationDetail?.user?.email || selectedCandidate.email}</dd></div><div><dt className="text-xs text-slate-500">Telefon</dt><dd className="mt-0.5 text-slate-800">{applicationDetail?.user?.profile?.phone || 'Belirtilmedi'}</dd></div><div><dt className="text-xs text-slate-500">Şehir</dt><dd className="mt-0.5 text-slate-800">{applicationDetail?.user?.profile?.location || selectedCandidate.profile?.location || 'Belirtilmedi'}</dd></div><div><dt className="text-xs text-slate-500">Başvuru tarihi</dt><dd className="mt-0.5 text-slate-800">{new Date(selectedCandidate.appliedAt).toLocaleString('tr-TR')}</dd></div></dl><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{applicationDetail?.user?.profile?.bio || 'Profil özeti belirtilmemiş.'}</p></section>
            {applicationDetail?.coverNote && <section className="rounded-2xl border border-slate-200 p-4"><h3 className="text-sm font-bold text-slate-900">Ön yazı</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{applicationDetail.coverNote}</p></section>}
            {cv && <section className="rounded-2xl border border-slate-200 p-4"><h3 className="text-sm font-bold text-slate-900">CV bilgileri</h3><p className="mt-1 text-xs text-slate-500">{cv.fileName} · {cv.overallScore == null ? 'CV puanı yok' : `CV analiz puanı ${cv.overallScore}/100`}</p>{cv.cvSkills?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{cv.cvSkills.map((item: any) => <Badge key={item.id} variant="slate">{item.skill?.name}</Badge>)}</div>}</section>}
          </div>}
        </div>
        <footer className="sticky bottom-0 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-8px_20px_-18px_rgba(15,23,42,0.5)] sm:px-7"><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" size="sm" isLoading={statusSaving} disabled={statusSaving || selectedCandidate.applicationStatus === 'INTERVIEW'} onClick={() => void updateCandidateStatus(selectedCandidate, 'INTERVIEW')}>Mülakata Al</Button><Button variant="secondary" size="sm" className="bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500" isLoading={statusSaving} disabled={statusSaving || selectedCandidate.applicationStatus === 'ACCEPTED'} leftIcon={<Check className="h-4 w-4"/>} onClick={() => void updateCandidateStatus(selectedCandidate, 'ACCEPTED')}>Başvuruyu Onayla</Button><Button variant="danger" size="sm" isLoading={statusSaving} disabled={statusSaving || selectedCandidate.applicationStatus === 'REJECTED'} leftIcon={<X className="h-4 w-4"/>} onClick={() => void updateCandidateStatus(selectedCandidate, 'REJECTED')}>Olumsuz Sonuçlandır</Button></div></footer>
      </aside>
    </div>}
  </div>;
};
