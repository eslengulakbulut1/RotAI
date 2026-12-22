import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3, RefreshCw, SearchCheck, ShieldCheck, Users, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { mapBackendJob } from '../../services/mappers';
import { Job, ScreeningCandidate, ScreeningPreview, ScreeningRecommendation, ScreeningSettings } from '../../types';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { useData } from '../../context/DataContext';

type GroupKey = keyof ScreeningPreview['groups'];
const groups: Array<{ key: GroupKey; label: string; recommendation: ScreeningRecommendation; icon: React.ElementType; color: string }> = [
  { key: 'interviewRecommended', label: 'Mülakat önerisi', recommendation: 'INTERVIEW_RECOMMENDED', icon: CheckCircle2, color: 'emerald' },
  { key: 'waitlist', label: 'Bekleme listesi', recommendation: 'WAITLIST', icon: Clock3, color: 'amber' },
  { key: 'rejectionRecommended', label: 'Olumsuz karar önerisi', recommendation: 'REJECTION_RECOMMENDED', icon: XCircle, color: 'rose' },
  { key: 'reviewRequired', label: 'İnceleme gerekli', recommendation: 'REVIEW_REQUIRED', icon: AlertTriangle, color: 'sky' }
];

const formatCategoryScore = (value: number | null | undefined) => value == null ? 'Bilinmiyor' : `%${value}`;
const sortCandidates = (items: ScreeningCandidate[]) => [...items].sort((a, b) => {
  if (a.matchScore == null && b.matchScore != null) return 1;
  if (a.matchScore != null && b.matchScore == null) return -1;
  if (a.matchScore != null && b.matchScore != null && a.matchScore !== b.matchScore) return b.matchScore - a.matchScore;
  const dateDifference = new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime();
  return dateDifference || a.applicationId.localeCompare(b.applicationId);
});

function CandidateCard({ candidate, onDetails }: { candidate: ScreeningCandidate; onDetails: () => void }) {
  const profile = candidate.profile || {};
  const name = `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || candidate.email;
  const recommendation = groups.find(group => group.recommendation === candidate.recommendation)!;
  const Icon = recommendation.icon;
  const colorStyles: Record<string, string> = {
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    rose: 'border-rose-200 bg-rose-50 text-rose-800',
    sky: 'border-sky-200 bg-sky-50 text-sky-800'
  };
  const skills = (items: ScreeningCandidate['matchedSkills']) => items.length
    ? items.map(skill => skill.name).join(', ')
    : 'Yok';

  return <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h3 className="truncate text-lg font-bold text-slate-900">{name}</h3>
        <p className="mt-0.5 text-sm text-brand-700">{profile.title || 'Pozisyon belirtilmedi'}</p>
        <p className="mt-1 text-xs text-slate-500">{profile.location || 'Konum belirtilmedi'} · CV: {candidate.cvStatus}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Badge variant={candidate.matchScore == null ? 'slate' : candidate.matchScore >= 70 ? 'success' : 'warning'} size="md">
          {candidate.matchScore == null ? 'Puan hesaplanamadı' : `%${candidate.matchScore} ilan uyumu`}
        </Badge>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${colorStyles[recommendation.color]}`}>
          <Icon className="h-3.5 w-3.5" />{recommendation.label}
        </span>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {[
        ['Teknik beceri', candidate.categoryScores?.technicalSkills],
        ['Deneyim', candidate.categoryScores?.experience],
        ['Eğitim', candidate.categoryScores?.education],
        ['Proje / sertifika', candidate.categoryScores?.projectsAndCertificates]
      ].map(([label, score]) => <div key={String(label)} className="rounded-xl bg-slate-50 px-3 py-2 text-center">
        <span className="block text-[11px] text-slate-500">{label}</span>
        <strong className="mt-0.5 block text-sm text-slate-800">{formatCategoryScore(score as number | null | undefined)}</strong>
      </div>)}
    </div>

    <div className="grid gap-3 sm:grid-cols-2">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-emerald-800">Eşleşen beceriler</p>
        <p className="mt-1 text-sm text-slate-700 break-words">{skills(candidate.matchedSkills)}</p>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-amber-800">Eksik / doğrulanamayan beceriler</p>
        <p className="mt-1 text-sm text-slate-700 break-words">{skills(candidate.missingSkills)}</p>
      </div>
    </div>

    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Sistem önerisinin gerekçesi</p>
      <p className="mt-1 text-sm leading-5 text-slate-700">{candidate.reason}</p>
    </div>
    <div className="flex justify-end border-t border-slate-100 pt-3">
      <Button variant="outline" size="sm" onClick={onDetails}>Aday ve beceri kanıtları</Button>
    </div>
  </article>;
}

export const EmployerScreeningPage: React.FC = () => {
  const { jobId: routeJobId } = useParams();
  const { showToast } = useData();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState(routeJobId || '');
  const [jobsLoading, setJobsLoading] = useState(true);
  const [settings, setSettings] = useState<ScreeningSettings | null>(null);
  const [minimumScore, setMinimumScore] = useState('70');
  const [quota, setQuota] = useState('10');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<ScreeningPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewLoadingExisting, setPreviewLoadingExisting] = useState(false);
  const [previewStale, setPreviewStale] = useState(false);
  const [pageError, setPageError] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [activeGroup, setActiveGroup] = useState<GroupKey>('interviewRecommended');
  const [selectedCandidate, setSelectedCandidate] = useState<ScreeningCandidate | null>(null);

  useEffect(() => {
    let active = true;
    api.jobs.getMine().then((raw: any[]) => {
      if (!active) return;
      const ownJobs = raw.map(mapBackendJob);
      setJobs(ownJobs);
      if (!routeJobId || !ownJobs.some(job => job.id === routeJobId)) setJobId(ownJobs[0]?.id || '');
    }).catch((error: any) => {
      if (active) setPageError(error.message || 'İlanlarınız yüklenemedi.');
    }).finally(() => { if (active) setJobsLoading(false); });
    return () => { active = false; };
  }, [routeJobId]);

  useEffect(() => {
    if (!jobId) {
      setSettings(null); setPreview(null); setPreviewStale(false); setSettingsLoading(false);
      return;
    }
    let active = true;
    setSettingsLoading(true);
    setPreviewLoadingExisting(true);
    setPageError('');
    setPreviewError('');
    setSettings(null);
    setPreview(null);
    setPreviewStale(false);
    Promise.allSettled([api.screening.getSettings(jobId), api.screening.getCandidates(jobId)]).then(([settingsResult, candidatesResult]) => {
      if (!active) return;
      if (settingsResult.status === 'fulfilled') {
        const current = settingsResult.value as ScreeningSettings;
        setSettings(current);
        setMinimumScore(String(current.minimumMatchScore));
        setQuota(String(current.technicalInterviewQuota));
      } else {
        setPageError((settingsResult.reason as any)?.message || 'Ön eleme ayarları yüklenemedi.');
      }
      if (candidatesResult.status === 'fulfilled') {
        setPreview(candidatesResult.value as ScreeningPreview);
        setPreviewStale(false);
      } else if ((candidatesResult.reason as any)?.status === 409) {
        setPreviewStale(true);
      } else {
        setPreviewError((candidatesResult.reason as any)?.message || 'Ön izleme sonuçları yüklenemedi.');
      }
    }).finally(() => {
      if (active) { setSettingsLoading(false); setPreviewLoadingExisting(false); }
    });
    return () => { active = false; };
  }, [jobId]);

  const selectedJob = jobs.find(job => job.id === jobId);
  const settingsDirty = !!settings && (Number(minimumScore) !== settings.minimumMatchScore || Number(quota) !== settings.technicalInterviewQuota);
  const validSettings = Number.isInteger(Number(minimumScore)) && Number(minimumScore) >= 0 && Number(minimumScore) <= 100
    && Number.isInteger(Number(quota)) && Number(quota) >= 0 && Number(quota) <= 500;
  const visibleCandidates = useMemo(() => preview ? sortCandidates(preview.groups[activeGroup]) : [], [preview, activeGroup]);

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!jobId || !validSettings || saving) return;
    setSaving(true);
    setPageError('');
    const changed = !settings || Number(minimumScore) !== settings.minimumMatchScore || Number(quota) !== settings.technicalInterviewQuota;
    try {
      const saved = await api.screening.updateSettings(jobId, {
        minimumMatchScore: Number(minimumScore),
        technicalInterviewQuota: Number(quota)
      }) as ScreeningSettings;
      setSettings(saved);
      setMinimumScore(String(saved.minimumMatchScore));
      setQuota(String(saved.technicalInterviewQuota));
      if (changed) { setPreview(null); setPreviewStale(true); }
      showToast('Ön eleme ayarları kaydedildi.', 'success');
    } catch (error: any) {
      setPageError(error.message || 'Ön eleme ayarları kaydedilemedi.');
    } finally { setSaving(false); }
  };

  const createPreview = async () => {
    if (!jobId || !settings || settingsDirty || !validSettings || previewLoading) return;
    setPreviewLoading(true);
    setPreviewError('');
    setPageError('');
    try {
      const nextPreview = await api.screening.createPreview(jobId) as ScreeningPreview;
      setPreview(nextPreview);
      setPreviewStale(false);
      setActiveGroup('interviewRecommended');
      showToast('Aday ön izlemesi güncellendi. Hiçbir başvuru durumu değiştirilmedi.', 'success');
    } catch (error: any) {
      setPreviewError(error.message || 'Aday ön izlemesi oluşturulamadı.');
    } finally { setPreviewLoading(false); }
  };

  const loadCurrentPreview = async () => {
    if (!jobId || previewLoadingExisting) return;
    setPreviewLoadingExisting(true);
    setPreviewError('');
    try {
      const current = await api.screening.getCandidates(jobId) as ScreeningPreview;
      setPreview(current);
      setPreviewStale(false);
    } catch (error: any) {
      if (error.status === 409) { setPreview(null); setPreviewStale(true); }
      else setPreviewError(error.message || 'Ön izleme durumu kontrol edilemedi.');
    } finally { setPreviewLoadingExisting(false); }
  };

  const selectedGroup = groups.find(group => group.key === activeGroup)!;
  const selectedProfile = selectedCandidate?.profile || {};
  const selectedName = selectedCandidate ? `${selectedProfile.firstName || ''} ${selectedProfile.lastName || ''}`.trim() || selectedCandidate.email : '';

  return <div className="space-y-7">
    <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600"><ShieldCheck className="h-4 w-4"/> İşveren araçları</span>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Otomatik Ön Eleme</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">İlan eşleşme puanına göre adayları sıralar ve ön eleme önerileri üretir.</p>
      </div>
      {preview?.createdAt && <p className="text-xs text-slate-500">Son ön izleme: {new Date(preview.createdAt).toLocaleString('tr-TR')} · Algoritma v{preview.algorithmVersion}</p>}
    </header>

    <section className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5" aria-label="Ön eleme mantığı">
      <h2 className="font-bold text-indigo-950">Ön eleme nasıl çalışır?</h2>
      <div className="mt-3 grid gap-3 text-sm text-indigo-950 sm:grid-cols-2 xl:grid-cols-4">
        <p><strong>1. İlan uyumu:</strong> Adayın CV kalitesi değil, bu ilana özel eşleşme puanı kullanılır.</p>
        <p><strong>2. Eşik:</strong> Eşiğin altındaki puanlar olumsuz karar önerisi alır.</p>
        <p><strong>3. Kontenjan:</strong> Eşiği geçen en yüksek puanlı ilk X aday mülakat önerisi, kalanlar bekleme listesi alır.</p>
        <p><strong>4. Puan yoksa:</strong> Aday inceleme gerekli grubuna alınır; otomatik elenmez.</p>
      </div>
      <p className="mt-4 border-t border-indigo-200 pt-3 text-xs font-semibold text-indigo-900">Bu aşama yalnızca öneri üretir. Başvuru durumu otomatik değişmez; aday kabul/ret edilmez ve e-posta gönderilmez.</p>
    </section>

    {pageError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{pageError}</div>}
    {jobsLoading ? <div className="rounded-2xl border bg-white p-6 text-sm text-slate-500">İlanlarınız yükleniyor…</div> : jobs.length === 0 ? <EmptyState icon={Users} title="Ön eleme için ilan bulunamadı" description="Önce şirketinize ait bir iş ilanı oluşturun." /> : <>
      <section className="grid gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2"><SearchCheck className="h-5 w-5 text-brand-600"/><h2 className="font-bold text-slate-900">İlan ve ayarlar</h2></div>
          <label className="block text-xs font-semibold text-slate-600">Ön eleme yapılacak ilan
            <select disabled={jobsLoading} value={jobId} onChange={event => setJobId(event.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100">
              {jobs.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}
            </select>
          </label>
          {selectedJob && <p className="mt-2 text-xs text-slate-500">{selectedJob.company} · {selectedJob.location} · {selectedJob.applicantsCount} başvuru</p>}
          <form onSubmit={saveSettings} className="mt-5 space-y-4 border-t border-slate-100 pt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-600">Minimum ilan uyum puanı
                <div className="relative mt-2"><input type="number" min={0} max={100} step={1} required value={minimumScore} onChange={event => setMinimumScore(event.target.value)} disabled={settingsLoading || saving} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 pr-10 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"/><span className="absolute right-3 top-2.5 text-sm text-slate-400">/100</span></div>
              </label>
              <label className="block text-xs font-semibold text-slate-600">Teknik mülakat kontenjanı
                <div className="relative mt-2"><input type="number" min={0} max={500} step={1} required value={quota} onChange={event => setQuota(event.target.value)} disabled={settingsLoading || saving} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 pr-14 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"/><span className="absolute right-3 top-2.5 text-sm text-slate-400">kişi</span></div>
              </label>
            </div>
            {!validSettings && <p role="alert" className="text-xs text-rose-700">Puan 0–100, kontenjan 0–500 arasında tam sayı olmalıdır.</p>}
            {settingsDirty && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Kaydedilmemiş ayar değişikliği var. Ön izleme için önce ayarları kaydedin.</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="outline" isLoading={saving} disabled={settingsLoading || !settings || !validSettings || !settingsDirty}>Ayarları Kaydet</Button>
              <Button type="button" variant="primary" leftIcon={<RefreshCw className="h-4 w-4"/>} isLoading={previewLoading} disabled={settingsLoading || !settings || !validSettings || settingsDirty || previewLoading} onClick={() => void createPreview()}>
                {preview ? 'Ön İzlemeyi Yenile' : 'Ön İzleme Oluştur'}
              </Button>
            </div>
            <p className="text-[11px] leading-4 text-slate-500">Puan, CV kalitesinden değil bu ilana özel mevcut eşleşme algoritmasından alınır. Öneriler işveren onayı değildir.</p>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-bold text-slate-900">Aday ön izleme</h2><p className="mt-1 text-xs text-slate-500">Başvurular puan ve öneri gruplarına göre incelenir.</p></div>
            {preview && <Button type="button" variant="ghost" size="sm" isLoading={previewLoadingExisting} onClick={() => void loadCurrentPreview()}>Güncelliği kontrol et</Button>}
          </div>
          {settingsLoading || previewLoadingExisting ? <div role="status" className="mt-6 flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent"/>Ayarlar ve güncel ön izleme kontrol ediliyor…</div> : null}
          {previewStale && !settingsDirty && <div role="status" className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/><div><strong>Güncel ön izleme yok.</strong><p className="mt-1">Ayarlar, ilan kriterleri veya aday puanları değişmiş olabilir. Güncel sonuçlar için ön izlemeyi yenileyin.</p></div></div><Button type="button" variant="primary" size="sm" leftIcon={<RefreshCw className="h-4 w-4"/>} isLoading={previewLoading} disabled={!settings || !validSettings || settingsDirty || previewLoading} onClick={() => void createPreview()}>Ön izlemeyi yenile</Button></div>}
          {previewError && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{previewError}</div>}
          {!preview && !previewStale && !previewError && !previewLoadingExisting && !settingsLoading && <div className="mt-5"><EmptyState icon={Users} title="Henüz ön izleme yok" description="Seçilen ilana başvuran adayların önerilerini görmek için ön izleme oluşturun." /></div>}
          {preview && !previewStale && !settingsDirty && <>
            <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {groups.map(group => {
                const Icon = group.icon;
                return <button key={group.key} type="button" aria-pressed={activeGroup === group.key} onClick={() => setActiveGroup(group.key)} className={`rounded-xl border p-3 text-left transition ${activeGroup === group.key ? 'border-brand-400 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium leading-4 text-slate-600">{group.label}</span><Icon className="h-4 w-4 shrink-0 text-slate-500"/></span>
                  <strong className="mt-1 block text-xl text-slate-900">{preview.groups[group.key].length}</strong>
                </button>;
              })}
            </div>
            {preview.candidates.length === 0 ? <div className="mt-5"><EmptyState icon={Users} title="Başvuran aday yok" description="Bu ilana henüz başvuru gelmemiş." /></div> : <div className="mt-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-800">{selectedGroup.label} <span className="font-normal text-slate-500">· puana göre sıralı</span></h3>
              {visibleCandidates.length ? visibleCandidates.map(candidate => <CandidateCard key={candidate.applicationId} candidate={candidate} onDetails={() => setSelectedCandidate(candidate)} />) : <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center"><p className="font-semibold text-slate-700">Bu grupta aday yok</p><p className="mt-1 text-sm text-slate-500">Diğer öneri gruplarını seçerek inceleyebilirsiniz.</p></div>}
            </div>}
          </>}
        </div>
      </section>
    </>}

    {selectedCandidate && <Modal isOpen onClose={() => setSelectedCandidate(null)} title="Aday ön eleme detayı" subtitle={`${selectedName} · ${selectedCandidate.cvFileName || 'CV dosyası yok'}`} maxWidth="2xl">
      <div className="space-y-5">
        <div className="rounded-xl bg-slate-50 p-4"><p className="font-semibold text-slate-900">{selectedProfile.title || 'Pozisyon belirtilmedi'}</p><p className="mt-1 text-sm text-slate-600">{selectedCandidate.email} · {selectedProfile.location || 'Konum belirtilmedi'}</p><p className="mt-2 text-sm leading-5 text-slate-700">{selectedProfile.bio || 'Profil özeti belirtilmemiş.'}</p></div>
        <div className="flex flex-wrap items-center gap-2"><Badge variant="brand" size="md">{selectedCandidate.matchScore == null ? 'Puan hesaplanamadı' : `%${selectedCandidate.matchScore} ilan uyumu`}</Badge><Badge variant="slate">CV: {selectedCandidate.cvStatus}</Badge></div>
        <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-700">{selectedCandidate.reason}</p>
        <div><h3 className="mb-2 text-sm font-bold text-emerald-800">Eşleşen beceriler ve CV kanıtları</h3>{selectedCandidate.matchedSkills.length ? <div className="space-y-2">{selectedCandidate.matchedSkills.map((skill, index) => <div key={`${skill.name}-${index}`} className="rounded-lg bg-emerald-50 p-3"><p className="font-semibold text-sm text-slate-900">{skill.name} {skill.importance && <span className="font-normal text-slate-500">· {skill.importance}</span>}</p>{skill.evidenceSources?.map((evidence, evidenceIndex) => <p key={`${evidence.source}-${evidenceIndex}`} className="mt-1 text-xs leading-5 text-slate-700">{evidence.title ? `${evidence.title}: ` : ''}{evidence.evidence}</p>)}{!skill.evidenceSources?.length && skill.cvEvidence && <p className="mt-1 text-xs text-slate-700">{skill.cvEvidence}</p>}</div>)}</div> : <p className="text-sm text-slate-500">Doğrulanmış eşleşen beceri bulunmuyor.</p>}</div>
        <div><h3 className="mb-2 text-sm font-bold text-amber-800">Eksik / doğrulanamayan beceriler</h3>{selectedCandidate.missingSkills.length ? <div className="flex flex-wrap gap-2">{selectedCandidate.missingSkills.map((skill, index) => <Badge key={`${skill.name}-${index}`} variant="warning">{skill.name}{skill.importance ? ` · ${skill.importance}` : ''}</Badge>)}</div> : <p className="text-sm text-slate-500">Eksik beceri bulunmuyor.</p>}</div>
        <div className="flex justify-end border-t pt-4"><Button variant="outline" onClick={() => setSelectedCandidate(null)}>Kapat</Button></div>
      </div>
    </Modal>}
  </div>;
};
