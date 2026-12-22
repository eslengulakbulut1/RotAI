import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, CheckCircle2, ChevronDown, MapPin, Search, Sparkles, X } from 'lucide-react';
import { api } from '../../services/api';
import { useData } from '../../context/DataContext';
import { AgentPreference, DiscoveredJob } from '../../types';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';

const portals = ['Savunma Kariyer', 'LinkedIn', 'Kariyer.net'];
const statusTabs = [
  { label: 'Tümü', value: '' }, { label: 'Onay Bekleyenler', value: 'READY_TO_APPLY' }, { label: 'Yeni Bulunanlar', value: 'DISCOVERED' },
  { label: 'Başvurulanlar', value: 'APPLIED' }, { label: 'Otomatik Başvurular', value: 'AUTO_APPLIED' }, { label: 'Pas Geçilenler', value: 'SKIPPED' }
];
const statusText: Record<string, string> = { DISCOVERED: 'Yeni bulundu', READY_TO_APPLY: 'Onay bekliyor', APPLIED: 'Başvuru kaydedildi', SKIPPED: 'Pas geçildi', FAILED: 'İşlem başarısız' };

export const SeekerJobAgentPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useData();
  const initialTab = searchParams.get('tab') === 'pending' ? 'READY_TO_APPLY' : searchParams.get('tab') === 'auto_applied' ? 'AUTO_APPLIED' : '';
  const [preference, setPreference] = useState<AgentPreference | null>(null);
  const [candidateTitle, setCandidateTitle] = useState('');
  const [preferencesExpanded, setPreferencesExpanded] = useState(false);
  const [jobs, setJobs] = useState<DiscoveredJob[]>([]);
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [approvingJobId, setApprovingJobId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<string | null>(null);
  const [expandedDescJob, setExpandedDescJob] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean; loading?: boolean } | null>(null);
  const [preparingInterviewJob, setPreparingInterviewJob] = useState<string | null>(null);
  const [roleInput, setRoleInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [coverLetters, setCoverLetters] = useState<Record<string, string>>({});

  const loadJobs = async () => {
    const result = await api.agent.getJobs() as DiscoveredJob[];
    setJobs(Array.isArray(result) ? result : []);
  };
  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'pending') setTab('READY_TO_APPLY');
    else if (paramTab === 'auto_applied') setTab('AUTO_APPLIED');
  }, [searchParams]);
  useEffect(() => {
    let active = true;
    void Promise.allSettled([api.agent.getPreferences(), api.agent.getJobs(), api.profile.get(), api.cv.getLatest()]).then(([prefResult, jobsResult, profileResult, cvResult]) => {
      if (!active) return;
      if (prefResult.status === 'fulfilled') {
        const loadedPreference = prefResult.value as AgentPreference;
        setPreference(loadedPreference);
        setPreferencesExpanded(loadedPreference.targetRoles.length === 0);
      }
      else setNotice({ text: 'Ajan ayarları yüklenemedi. Yenileyip tekrar deneyin.', error: true });
      if (jobsResult.status === 'fulfilled') setJobs(Array.isArray(jobsResult.value) ? jobsResult.value as DiscoveredJob[] : []);
      else setNotice({ text: 'İlan listesi şu anda yüklenemedi.', error: true });
      const profileTitle = profileResult.status === 'fulfilled' ? String((profileResult.value as { title?: string | null })?.title || '').trim() : '';
      const latestCv = cvResult.status === 'fulfilled' ? cvResult.value as { experiences?: Array<{ position?: string }> } | null : null;
      const cvTitle = latestCv?.experiences?.find(experience => experience.position?.trim())?.position?.trim() || '';
      setCandidateTitle(profileTitle || cvTitle);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const highMatchThreshold = preference?.minMatchScore ?? 55;
  const stats = useMemo(() => ({ total: jobs.length, high: jobs.filter(job => job.matchScore >= highMatchThreshold).length, applied: jobs.filter(job => job.status === 'APPLIED').length, pending: jobs.filter(job => job.status === 'READY_TO_APPLY').length }), [jobs, highMatchThreshold]);
  const visibleJobs = useMemo(() => {
    if (!tab) return jobs;
    if (tab === 'AUTO_APPLIED') return jobs.filter(job => job.autoApplied);
    return jobs.filter(job => job.status === tab);
  }, [jobs, tab]);
  const updateList = (key: 'targetRoles' | 'preferredLocations', value: string) => {
    const clean = value.replace(/[,\n]+$/, '').trim();
    if (!clean || !preference) return;
    const current = preference[key];
    if (!current.some(item => item.toLocaleLowerCase('tr-TR') === clean.toLocaleLowerCase('tr-TR'))) setPreference({ ...preference, [key]: [...current, clean] });
    if (key === 'targetRoles') setRoleInput(''); else setLocationInput('');
  };
  const removeItem = (key: 'targetRoles' | 'preferredLocations', item: string) => preference && setPreference({ ...preference, [key]: preference[key].filter(value => value !== item) });
  const save = async () => {
    if (!preference) return;
    setSaving(true); setNotice(null);
    try { setPreference(await api.agent.updatePreferences(preference) as AgentPreference); setNotice({ text: 'Ajan tercihleri kaydedildi.' }); }
    catch (error: any) { setNotice({ text: error.message || 'Ayarlar kaydedilemedi.', error: true }); }
    finally { setSaving(false); }
  };
  const scan = async () => {
    setScanning(true); setNotice(null);
    try { await savePreferencesSilently(); const result = await api.agent.scan() as { scannedCount?: number }; await loadJobs(); setTab(''); setSearchParams({}, { replace: true }); setNotice({ text: `${result.scannedCount ?? 'Yeni'} ilan tarandı ve CV uyumu hesaplandı.` }); }
    catch (error: any) { setNotice({ text: error.message || 'İlan taraması başlatılamadı.', error: true }); }
    finally { setScanning(false); }
  };
  const savePreferencesSilently = async () => { if (preference) setPreference(await api.agent.updatePreferences(preference) as AgentPreference); };
  const selectTab = (value: string) => {
    setTab(value);
    if (value === 'READY_TO_APPLY') setSearchParams({ tab: 'pending' }, { replace: true });
    else if (value === 'AUTO_APPLIED') setSearchParams({ tab: 'auto_applied' }, { replace: true });
    else setSearchParams({}, { replace: true });
  };
  const apply = async (job: DiscoveredJob) => {
    try { await api.agent.apply(job.id, coverLetters[job.id] ?? job.generatedCoverLetter ?? undefined); await loadJobs(); setNotice({ text: 'Başvuru RotAI içinde kaydedildi. Dış portal gönderimi yapılmadı.' }); }
    catch (error: any) { setNotice({ text: error.message || 'Başvuru kaydedilemedi.', error: true }); }
  };
  const approveApply = async (job: DiscoveredJob) => {
    setApprovingJobId(job.id);
    try {
      await api.agent.approveApply(job.id, coverLetters[job.id] ?? job.generatedCoverLetter ?? undefined);
      await loadJobs();
      selectTab('AUTO_APPLIED');
      const msg = 'Başvuru takip kaydı oluşturuldu ve n8n akışı tetiklendi.';
      setNotice({ text: msg });
      showToast(msg, 'success');
    } catch (error: any) {
      const msg = error.message || 'Onaylı başvuru tamamlanamadı.';
      setNotice({ text: msg, error: true });
      showToast(msg, 'error');
    } finally {
      setApprovingJobId(null);
    }
  };
  const skip = async (job: DiscoveredJob) => {
    try { await api.agent.skip(job.id); await loadJobs(); setNotice({ text: 'İlan pas geçilenlere taşındı.' }); }
    catch (error: any) { setNotice({ text: error.message || 'İlan güncellenemedi.', error: true }); }
  };
  const prepareInterview = async (job: DiscoveredJob) => {
    if (preparingInterviewJob) return;
    setPreparingInterviewJob(job.id);
    setNotice({ text: 'Mülakat soruları hazırlanıyor…', loading: true });
    try {
      const result = await api.agent.createInterview(job.id) as { sessionId?: string; id?: string };
      const sessionId = result.sessionId || result.id;
      if (!sessionId) throw new Error('Mülakat oturumu kimliği dönmedi.');
      navigate(`/seeker/interviews/${sessionId}`);
    } catch (error: any) {
      setNotice({ text: error.message || 'Teknik mülakat oluşturulamadı. Lütfen tekrar deneyin.', error: true });
    } finally {
      setPreparingInterviewJob(null);
    }
  };
  const roleTagInput = (label: string, value: string, setValue: (value: string) => void, listKey: 'targetRoles' | 'preferredLocations', placeholder: string) => <div>
    <label className="mb-2 block text-sm font-semibold text-slate-700">{label}</label>
    <div className="flex min-h-11 flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2 focus-within:border-blue-600 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-600/10">
      {preference?.[listKey].map(item => <span key={item} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">{item}<button type="button" aria-label={`${item} kaldır`} onClick={() => removeItem(listKey, item)}><X size={13} /></button></span>)}
      <input className="min-w-36 flex-1 bg-transparent px-1 py-1 text-sm outline-none" value={value} onChange={event => setValue(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); updateList(listKey, value); } }} onBlur={() => value.trim() && updateList(listKey, value)} placeholder={placeholder} />
    </div>
    {listKey === 'targetRoles' && preference?.targetRoles.length === 0 && candidateTitle && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600"><span>Aktif CV’nizden öneri: <strong className="text-slate-800">{candidateTitle}</strong></span><button type="button" onClick={() => updateList('targetRoles', candidateTitle)} className="font-semibold text-blue-700 hover:underline">Hedef olarak ekle</button></div>}
    <p className="mt-1 text-xs text-slate-500">Her değeri Enter ile ekleyin.</p>
  </div>;

  if (loading) return <div className="space-y-5"><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>;
  return <main className="space-y-5">
    <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-blue-700"><Sparkles size={14} /> Akıllı iş keşfi</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Otonom Kariyer Ajanı</h1><p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">CV’nize ve tercihlerinize uygun fırsatları keşfedin, başvurularınızı yönetin.</p></div><Button onClick={() => void scan()} disabled={scanning || saving}>{scanning ? 'İlanlar taranıyor…' : <><Search size={16} className="mr-2" />İlanları tara</>}</Button>
    </header>
    {notice && <div role={notice.error ? 'alert' : 'status'} aria-live="polite" className={`rounded-xl border px-4 py-3 text-sm ${notice.error ? 'border-rose-200 bg-rose-50 text-rose-800' : notice.loading ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{notice.text}</div>}

    <details open={preferencesExpanded} className="group rounded-xl border border-slate-200 bg-white">
      <summary onClick={event => { event.preventDefault(); setPreferencesExpanded(value => !value); }} className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">Ajan tercihleri</span>
          <span className="mt-0.5 block text-xs text-slate-500">Hedef roller, konum, eşleşme eşiği ve tarama kaynakları</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          {preference && (
            <>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-800">
                {preference.targetRoles.length > 0 ? `${preference.targetRoles.slice(0, 2).join(', ')}${preference.targetRoles.length > 2 ? ` +${preference.targetRoles.length - 2}` : ''}` : 'Rol seçilmedi'}
              </span>
              {preference.preferredLocations.length > 0 && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                  {preference.preferredLocations.slice(0, 2).join(', ')}{preference.preferredLocations.length > 2 ? ` +${preference.preferredLocations.length - 2}` : ''}
                </span>
              )}
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                %{preference.minMatchScore}+
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                {preference.targetPortals.length > 0 ? preference.targetPortals.join(', ') : 'Kaynak yok'}
              </span>
              {preference.autoApplyEnabled && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  Onaylı Otomatik
                </span>
              )}
            </>
          )}
          <ChevronDown className="ml-1 h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
        </div>
      </summary>
      <section className="border-t border-slate-100 p-4 sm:p-5">
      <div className="mb-5 flex flex-wrap items-center justify-end gap-3"><Button variant="outline" onClick={() => void save()} disabled={saving}>{saving ? 'Kaydediliyor…' : 'Tercihleri kaydet'}</Button></div>
      {preference && <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">{roleTagInput('Hedef pozisyonlar', roleInput, setRoleInput, 'targetRoles', candidateTitle || 'Örn. hedef unvan')}{roleTagInput('Konum tercihleri', locationInput, setLocationInput, 'preferredLocations', 'Örn. İstanbul veya Uzaktan')}
          <div><label htmlFor="agent-score" className="flex items-center justify-between text-sm font-semibold text-slate-700"><span>Minimum CV uyum skoru</span><span className="rounded-full bg-blue-50 px-2.5 py-1 font-bold text-blue-800">%{preference.minMatchScore}</span></label><input id="agent-score" type="range" min={50} max={95} step={5} value={preference.minMatchScore} onChange={event => setPreference({ ...preference, minMatchScore: Number(event.target.value) })} className="mt-3 w-full accent-blue-700" /><div className="flex justify-between text-xs text-slate-400"><span>%50</span><span>%95</span></div></div>
        </div>
        <div className="space-y-5"><fieldset><legend className="mb-2 text-sm font-semibold text-slate-700">Taranacak portallar</legend><div className="flex flex-wrap gap-2">{portals.map(portal => <label key={portal} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${preference.targetPortals.includes(portal) ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-600'}`}><input type="checkbox" checked={preference.targetPortals.includes(portal)} onChange={event => setPreference({ ...preference, targetPortals: event.target.checked ? [...preference.targetPortals, portal] : preference.targetPortals.filter(value => value !== portal) })} className="accent-blue-700" />{portal}</label>)}</div></fieldset>
          <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4"><input type="checkbox" className="mt-1 accent-blue-700" checked={preference.autoApplyEnabled} onChange={event => setPreference({ ...preference, autoApplyEnabled: event.target.checked })} /><span><span className="block text-sm font-semibold text-slate-900">Otomatik başvuru modu</span><span className="mt-1 block text-xs leading-5 text-slate-600">Eşik üstü ilanlar için kişiselleştirilmiş ön yazı hazırlayıp başvuru durumunu RotAI’da kaydeder. Dış portala otomatik gönderim şu anda yapılmaz.</span></span></label>
        </div>
      </div>}
      </section>
    </details>

    <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">{[
      { label: 'Bulunan ilanlar', value: stats.total, icon: BriefcaseBusiness }, { label: `Yüksek uyumlu · %${highMatchThreshold}+`, value: stats.high, icon: Sparkles }, { label: 'Başvurulan', value: stats.applied, icon: CheckCircle2 }
    ].map(item => <div key={item.label} className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"><span className="rounded-xl bg-blue-50 p-3 text-blue-700"><item.icon size={20} /></span><div><p className="text-2xl font-bold text-slate-900">{item.value}</p><p className="text-sm text-slate-500">{item.label}</p></div></div>)}</section>

    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-xl font-bold text-slate-900">Size uygun ilanlar</h2><p className="mt-1 text-sm text-slate-500">Uyum puanı yüksek ilanlar önce gösterilir.</p></div><div className="flex flex-wrap gap-2">{statusTabs.map(item => <button key={item.value} onClick={() => selectTab(item.value)} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ${tab === item.value ? 'bg-blue-700 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}><span>{item.label}</span>{item.value === 'READY_TO_APPLY' && stats.pending > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tab === item.value ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}`}>{stats.pending}</span>}</button>)}</div></div>
      {visibleJobs.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><Search className="mx-auto text-slate-400" size={28} /><h3 className="mt-3 font-semibold text-slate-900">Henüz ilan bulunamadı</h3><p className="mt-1 text-sm text-slate-500">Tercihlerinizi kaydedip ilan taramasını başlatın.</p><Button className="mt-4" onClick={() => void scan()} disabled={scanning}>{scanning ? 'Taranıyor…' : 'Şimdi ilanları tara'}</Button></div> : visibleJobs.map(job => {
        const matchedSkills = job.matchedSkills || [];
        const scoreTheme = job.matchScore >= 75 ? 'bg-emerald-50 text-emerald-800' : job.matchScore >= 55 ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-700';
        const descExpanded = expandedDescJob === job.id;
        return <article key={job.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant="info">{job.portal}</Badge><Badge variant={job.status === 'APPLIED' ? 'success' : job.status === 'READY_TO_APPLY' ? 'warning' : 'slate'}>{statusText[job.status] || job.status}</Badge>{job.autoApplied && <Badge variant="brand">Otomatik Başvuru</Badge>}</div><h3 className="mt-3 text-lg font-bold text-slate-900">{job.title}</h3><p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600"><span className="font-semibold">{job.company}</span>{job.location && <span className="inline-flex items-center gap-1"><MapPin size={14} />{job.location}</span>}</p>{job.matchReason && <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm leading-6 text-slate-700">{job.matchReason}</p>}<p className="mt-2.5 text-sm leading-6 text-slate-600">{descExpanded ? job.description : `${job.description.slice(0, 220)}${job.description.length > 220 ? '…' : ''}`}{job.description.length > 220 && <button type="button" onClick={() => setExpandedDescJob(descExpanded ? null : job.id)} className="ml-1.5 font-semibold text-blue-700 hover:underline">{descExpanded ? 'Daha az göster' : 'İlan detayını oku'}</button>}</p><div className="mt-3 space-y-2.5">{matchedSkills.length > 0 && <div><p className="mb-1.5 text-xs font-semibold text-emerald-700">Eşleşen Yetkinlikler</p><div className="flex flex-wrap gap-1.5">{matchedSkills.map(skill => <Badge key={`matched-${skill}`} variant="success">{skill}</Badge>)}</div></div>}{job.missingSkills.length > 0 && <div><p className="mb-1.5 text-xs font-semibold text-amber-700">Eksik / Geliştirilecek Yetkinlikler</p><div className="flex flex-wrap gap-1.5">{job.missingSkills.map(skill => <Badge key={`missing-${skill}`} variant="warning">{skill}</Badge>)}</div></div>}</div></div><div className={`flex items-center gap-3 self-start rounded-2xl px-4 py-3 ${scoreTheme}`}><div className="text-right"><p className="text-2xl font-extrabold">%{job.matchScore}</p><p className="text-xs font-medium opacity-85">CV uyumu</p></div></div></div>
        {activeJob === job.id && <div className="mt-5 border-t border-slate-100 pt-4"><label className="mb-2 block text-sm font-semibold text-slate-700">Kişiselleştirilmiş ön yazı</label><textarea className="min-h-32 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10" value={coverLetters[job.id] ?? job.generatedCoverLetter ?? ''} onChange={event => setCoverLetters({ ...coverLetters, [job.id]: event.target.value })} placeholder="Başvuru için kısa bir ön yazı hazırlayın…" /></div>}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          {job.status === 'READY_TO_APPLY' ? (
            <Button variant="primary" onClick={() => void approveApply(job)} isLoading={approvingJobId === job.id} disabled={Boolean(approvingJobId)}>
              {approvingJobId === job.id ? 'Onaylanıyor…' : 'Onayla & Başvur'}
            </Button>
          ) : (
            <Button onClick={() => void apply(job)} disabled={job.status === 'APPLIED' || job.status === 'SKIPPED'}>
              {job.status === 'APPLIED' ? 'Başvuru kaydedildi' : 'Tek Tıkla Başvur'}
            </Button>
          )}
          <Button variant="outline" onClick={() => activeJob === job.id ? setActiveJob(null) : setActiveJob(job.id)}>{activeJob === job.id ? 'Ön yazıyı kapat' : job.generatedCoverLetter ? 'Ön yazıyı incele / düzenle' : 'Ön yazı ekle'}</Button>
          <Button variant="outline" onClick={() => void prepareInterview(job)} disabled={Boolean(preparingInterviewJob)} isLoading={preparingInterviewJob === job.id}>{preparingInterviewJob === job.id ? 'Mülakat soruları hazırlanıyor…' : 'Teknik Mülakata Hazırlan'}</Button>
          {job.status !== 'SKIPPED' && job.status !== 'APPLIED' && <Button variant="outline" onClick={() => void skip(job)}>Pas Geç</Button>}
          <a href={job.jobUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 px-2 py-2 text-sm font-semibold text-blue-700 hover:text-blue-900">İlan kaynağı <ArrowUpRight size={15} /></a>
        </div>
      </article>;
      })}
    </section>
  </main>;
};
