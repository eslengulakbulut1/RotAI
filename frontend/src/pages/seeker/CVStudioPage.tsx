import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Archive, ArrowLeft, Check, Clock3, Eye, FilePlus2, FileText, Pencil, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Badge } from '../../components/common/Badge';
import { CVEditor } from '../../components/cv-studio/CVEditor';
import { CVPreview } from '../../components/cv-studio/CVPreview';
import { api } from '../../services/api';
import { generationStatusLabels, reviewStatusLabels } from '../../services/mappers';
import type { GeneratedCVContent, GeneratedCVRecord, SourceCVOption, TailoredCVJobOption } from '../../types/tailoredCv';

const cardClass = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const selectClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100';


function generationVariant(status: string): 'brand' | 'warning' | 'success' | 'danger' {
  if (status === 'COMPLETED') return 'success';
  if (status === 'FAILED') return 'danger';
  if (status === 'PROCESSING') return 'warning';
  return 'brand';
}

function reviewVariant(status: string): 'warning' | 'success' | 'slate' {
  if (status === 'APPROVED') return 'success';
  if (status === 'ARCHIVED') return 'slate';
  return 'warning';
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Tarih belirtilmemiş' : date.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
}

const changeTypeLabels: Record<string, string> = {
  added_summary: 'Özet eklendi', rewritten: 'Yeniden ifade edildi', reordered: 'Sıralama güncellendi',
  removed: 'Bölüm çıkarıldı', domain_mismatch: 'Alan uyuşmazlığı koruması', template_fallback: 'Güvenli şablon yedeği', validation_note: 'Doğrulama notu'
};
const changeSectionLabels: Record<string, string> = {
  summary: 'Profesyonel Özet', domain_mismatch: 'Alan Uyumu', skills: 'Teknik Beceriler',
  experiences: 'Deneyimler', experience: 'Deneyimler', education: 'Eğitim', educations: 'Eğitim',
  projects: 'Projeler', certificates: 'Sertifikalar', languages: 'Yabancı Diller',
  personal_info: 'Kişisel Bilgiler', personalinfo: 'Kişisel Bilgiler', validation_note: 'Doğrulama Notu',
  'alan uyumu': 'Alan Uyumu', 'alan uyuşmazlığı': 'Alan Uyumu', 'beceriler': 'Teknik Beceriler',
  'deneyim': 'Deneyimler', 'eğitim': 'Eğitim', 'projeler': 'Projeler', 'sertifikalar': 'Sertifikalar', 'yabancı diller': 'Yabancı Diller'
};

function changeSectionLabel(section: string) {
  const key = section.trim().replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLocaleLowerCase('tr-TR').replace(/[\s-]+/g, '_');
  return changeSectionLabels[key] || changeSectionLabels[section.trim().toLocaleLowerCase('tr-TR')] || section;
}

export const CVStudioPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [records, setRecords] = useState<GeneratedCVRecord[]>([]);
  const [sourceCVs, setSourceCVs] = useState<SourceCVOption[]>([]);
  const [jobs, setJobs] = useState<TailoredCVJobOption[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<GeneratedCVRecord | null>(null);
  const [draft, setDraft] = useState<GeneratedCVContent | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [sourceCVId, setSourceCVId] = useState('');
  const [jobId, setJobId] = useState('');
  const [loading, setLoading] = useState(true);
  const [recordLoading, setRecordLoading] = useState(false);
  const [creating, setCreating] = useState<'general' | 'job' | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [pendingReviewAction, setPendingReviewAction] = useState<{ record: GeneratedCVRecord; action: 'approve' | 'archive' } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sourceError, setSourceError] = useState('');
  const [jobsError, setJobsError] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const skipNextPopstate = useRef(false);

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError(null);
    const [cvResult, sourceResult, jobResult] = await Promise.allSettled([
      api.tailoredCVs.getAll(), api.cv.getAll(), api.jobs.getAll()
    ]);
    if (cvResult.status === 'fulfilled') setRecords(cvResult.value as GeneratedCVRecord[]);
    else setError(cvResult.reason?.message || 'CV sürümleri yüklenemedi.');
    if (sourceResult.status === 'fulfilled') {
      setSourceError('');
      const completed = (sourceResult.value as SourceCVOption[]).filter(cv => cv.analysisStatus === 'COMPLETED' && (cv.aiAnalyses || []).some(item => item.status === 'COMPLETED'));
      setSourceCVs(completed);
      setSourceCVId(current => completed.some(cv => cv.id === current) ? current : completed[0]?.id || '');
    } else setSourceError(sourceResult.reason?.message || 'Kaynak CV listesi yüklenemedi. Yeniden deneyin.');
    if (jobResult.status === 'fulfilled') {
      const sorted = (jobResult.value as TailoredCVJobOption[])
        .filter(job => job.status === 'ACTIVE')
        .sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1) || new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setJobs(sorted);
      setJobsError('');
    }
    else setJobsError(jobResult.reason?.message || 'İlan listesi yüklenemedi. Yeniden deneyin.');
    if (!quiet) setLoading(false);
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  useEffect(() => {
    const requestedJobId = searchParams.get('jobId');
    if (requestedJobId && jobs.some(job => job.id === requestedJobId)) setJobId(requestedJobId);
  }, [jobs, searchParams]);

  useEffect(() => {
    if (!id) { setSelectedRecord(null); setDraft(null); return; }
    let active = true;
    setSelectedRecord(null);
    setDraft(null);
    setTitleDraft('');
    setError(null);
    setRecordLoading(true);
    api.tailoredCVs.getById(id).then((record: GeneratedCVRecord) => {
      if (!active) return;
      setSelectedRecord(record);
      setDraft(record.content ? structuredClone(record.content) : null);
      setTitleDraft(record.title);
      setError(null);
    }).catch((reason: any) => { if (active) { setSelectedRecord(null); setDraft(null); setError(reason.message || 'CV sürümü yüklenemedi.'); } })
      .finally(() => { if (active) setRecordLoading(false); });
    return () => { active = false; };
  }, [id]);

  const editing = searchParams.get('edit') === '1';
  const dirty = Boolean(editing && selectedRecord && draft && (
    JSON.stringify(draft) !== JSON.stringify(selectedRecord.content) || titleDraft !== selectedRecord.title
  ));

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const confirmNavigation = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin === window.location.origin && `${destination.pathname}${destination.search}` !== `${window.location.pathname}${window.location.search}`
        && !window.confirm('Kaydedilmemiş değişiklikleriniz var. Sayfadan ayrılmak istiyor musunuz?')) {
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      }
    };
    const confirmHistoryNavigation = () => {
      if (skipNextPopstate.current) { skipNextPopstate.current = false; return; }
      if (!window.confirm('Kaydedilmemiş değişiklikleriniz var. Sayfadan ayrılmak istiyor musunuz?')) {
        skipNextPopstate.current = true;
        window.history.go(1);
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('popstate', confirmHistoryNavigation);
    document.addEventListener('click', confirmNavigation, true);
    return () => { window.removeEventListener('beforeunload', beforeUnload); window.removeEventListener('popstate', confirmHistoryNavigation); document.removeEventListener('click', confirmNavigation, true); };
  }, [dirty]);

  const availableJobs = jobs;

  const createTemplate = async (forJob: boolean) => {
    if (!sourceCVId) { setError('Tamamlanmış analizli bir kaynak CV seçin.'); return; }
    if (forJob && !jobId) { setError('Bir iş ilanı seçin.'); return; }
    setCreating(forJob ? 'job' : 'general'); setError(null); setNotice(null);
    try {
      const generated = await api.tailoredCVs.createTemplate(sourceCVId, forJob ? jobId : undefined) as GeneratedCVRecord;
      await loadData(true);
      navigate(`/seeker/cv-studio/${generated.id}`);
    } catch (reason: any) {
      setError(reason.message || 'CV taslağı oluşturulamadı. Kaynak CV analizini ve seçiminizi kontrol edin.');
      await loadData(true);
    } finally { setCreating(null); }
  };

  const changeReviewStatus = async (record: GeneratedCVRecord, action: 'approve' | 'archive') => {
    setUpdatingStatus(record.id); setError(null); setNotice(null);
    try {
      const updated = action === 'approve' ? await api.tailoredCVs.approve(record.id) : await api.tailoredCVs.archive(record.id);
      setRecords(current => current.map(item => item.id === record.id ? updated : item));
      if (selectedRecord?.id === record.id) setSelectedRecord(updated);
      setNotice(action === 'approve' ? 'CV onaylandı.' : 'CV arşivlendi.');
    } catch (reason: any) { setError(reason.message || 'CV durumu güncellenemedi.'); }
    finally { setUpdatingStatus(null); }
  };

  const startEdit = (record: GeneratedCVRecord) => {
    if (record.status !== 'COMPLETED' || record.reviewStatus !== 'DRAFT' || !record.content) return;
    setDraft(structuredClone(record.content)); setTitleDraft(record.title);
    navigate(`/seeker/cv-studio/${record.id}?edit=1`);
  };

  const discardChanges = () => {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler silinsin mi?')) return;
    if (selectedRecord?.content) setDraft(structuredClone(selectedRecord.content));
    setTitleDraft(selectedRecord?.title || '');
    navigate(`/seeker/cv-studio/${selectedRecord?.id}`);
  };

  const saveChanges = async () => {
    if (!selectedRecord || !draft) return;
    if (!titleDraft.trim()) {
      setError('CV başlığı boş bırakılamaz.'); return;
    }
    setSaving(true); setError(null); setNotice(null);
    try {
      const updated = await api.tailoredCVs.update(selectedRecord.id, { title: titleDraft, content: draft }) as GeneratedCVRecord;
      setSelectedRecord(updated); setDraft(updated.content ? structuredClone(updated.content) : null); setTitleDraft(updated.title);
      setRecords(current => current.map(item => item.id === updated.id ? updated : item));
      navigate(`/seeker/cv-studio/${updated.id}`);
      setNotice('Taslak CV kaydedildi. Onaylamadan önce önizlemeyi kontrol edin.');
    } catch (reason: any) {
      setError(reason.message || 'Değişiklikler kaydedilemedi. Kaynak CV doğrulama kurallarını kontrol edin.');
    } finally { setSaving(false); }
  };

  const backToList = () => {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikleriniz var. CV listesine dönmek istiyor musunuz?')) return;
    navigate('/seeker/cv-studio');
  };

  if (loading && !id) return <div className="space-y-4"><div className="h-24 animate-pulse rounded-2xl bg-slate-200" /><div className="h-64 animate-pulse rounded-2xl bg-slate-200" /></div>;

  if (id) {
    if (recordLoading) return <div role="status" className="rounded-2xl bg-white p-8 text-sm text-slate-500">CV sürümü yükleniyor…</div>;
    if (!selectedRecord) return <div className="space-y-4"><Button variant="outline" onClick={backToList} leftIcon={<ArrowLeft className="h-4 w-4" />}>CV listesine dön</Button>{error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}</div>;
    const previewContent = editing ? draft : selectedRecord.content;
    const canEdit = selectedRecord.status === 'COMPLETED' && selectedRecord.reviewStatus === 'DRAFT' && Boolean(selectedRecord.content);

    return <div className="space-y-5">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><button type="button" onClick={backToList} className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" />CV'lerim</button><p className="text-xs font-bold uppercase tracking-wider text-brand-700">CV Stüdyosu</p><h1 className="mt-1 truncate text-2xl font-extrabold text-slate-950 sm:text-3xl">{selectedRecord.title}</h1><p className="mt-1 text-sm text-slate-500">Sürüm {selectedRecord.version} · {dateLabel(selectedRecord.createdAt)}</p></div>
        <div className="flex flex-wrap gap-2">
          {!editing && canEdit && <Button variant="outline" onClick={() => startEdit(selectedRecord)} leftIcon={<Pencil className="h-4 w-4" />}>Düzenle</Button>}
          {editing && <><Button variant="outline" onClick={discardChanges}>Vazgeç</Button><Button onClick={() => void saveChanges()} isLoading={saving} disabled={!dirty} leftIcon={<Check className="h-4 w-4" />}>Kaydet</Button></>}
          {!editing && selectedRecord.status === 'COMPLETED' && selectedRecord.reviewStatus === 'DRAFT' && <Button onClick={() => setPendingReviewAction({ record: selectedRecord, action: 'approve' })} leftIcon={<Check className="h-4 w-4" />}>Onayla</Button>}
          {!editing && selectedRecord.status === 'COMPLETED' && selectedRecord.reviewStatus !== 'ARCHIVED' && <Button variant="outline" onClick={() => setPendingReviewAction({ record: selectedRecord, action: 'archive' })} leftIcon={<Archive className="h-4 w-4" />}>Arşivle</Button>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2"><Badge variant={generationVariant(selectedRecord.status)}>{generationStatusLabels[selectedRecord.status] || 'Durum bilinmiyor'}</Badge><Badge variant={reviewVariant(selectedRecord.reviewStatus)}>{reviewStatusLabels[selectedRecord.reviewStatus] || 'İnceleme durumu bilinmiyor'}</Badge><Badge variant="slate">{selectedRecord.type === 'JOB_TAILORED' || selectedRecord.type === 'JOB_TEMPLATE' ? 'İlana özel' : selectedRecord.type === 'GENERAL_TEMPLATE' ? 'Genel CV' : 'Genel optimize'}</Badge>{selectedRecord.aiProvider === 'Template fallback' ? <Badge variant="warning">Gemini kullanılamadı · güvenli şablon</Badge> : (selectedRecord.type === 'GENERAL_TEMPLATE' || selectedRecord.type === 'JOB_TEMPLATE') && <Badge variant="info">Şablon · AI kullanılmadı</Badge>}{selectedRecord.jobSnapshot?.title && <Badge variant="info">{selectedRecord.jobSnapshot.title}</Badge>}</div>
      {selectedRecord.status === 'FAILED' && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><strong>CV oluşturulamadı.</strong><p className="mt-1">{selectedRecord.errorMessage || 'Bu CV sürümü tamamlanamadı.'}</p></div>}
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}
      {selectedRecord.reviewStatus === 'APPROVED' && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">Bu CV onaylandı ve salt okunur durumda. Yeni değişiklikler için ayrı bir CV sürümü oluşturun.</div>}
      {editing && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Kaynak CV’de bulunmayan yeni beceri veya olgular backend tarafından reddedilir. İsim, şirket, dönem, eğitim ve proje kimlik bilgileri kaynak kanıtlarla doğrulanır.</div>}

      {previewContent && selectedRecord.content ? <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="min-w-0">{editing && draft ? <CVEditor content={draft} onChange={setDraft} record={selectedRecord} title={titleDraft} onTitleChange={setTitleDraft} />
          : <div className="rounded-2xl border border-slate-200 bg-slate-100 p-3 sm:p-5"><CVPreview content={selectedRecord.content} title={selectedRecord.title} /></div>}</div>
        <div className="min-w-0 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-slate-100 p-3 sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold text-slate-700">Canlı önizleme</h2><span className="text-xs text-slate-500">Tek sütun · ATS uyumlu</span></div><CVPreview content={previewContent} title={titleDraft || selectedRecord.title} /></div>
          <section className={cardClass}><div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand-600" /><h2 className="font-bold text-slate-900">CV değişiklik raporu</h2></div>{(previewContent?.changes || []).length ? <ul className="mt-3 space-y-3">{previewContent?.changes?.map((change, index) => {
            const evidenceById = new Map((selectedRecord.sourceSnapshot.evidence || []).map(item => [item.id, item.text]));
            return <li key={`${change.section}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-slate-900">{changeSectionLabel(change.section)}</strong><span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-700">{changeTypeLabels[change.changeType] || change.changeType}</span></div><p className="mt-2 text-sm leading-5 text-slate-700">{change.reason}</p>{change.evidence.length > 0 && <div className="mt-2 border-l-2 border-emerald-300 pl-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Kaynak kanıt</p><ul className="mt-1 space-y-1 text-xs leading-5 text-slate-600">{change.evidence.map(id => <li key={id}>{evidenceById.get(id) || 'Kaynak CV kanıtı'}</li>)}</ul></div>}</li>;
          })}</ul> : <p className="mt-2 text-sm leading-6 text-slate-600">Bu sürüm için doğrulanabilir bir bölüm değişikliği raporu bulunmuyor.</p>}</section>
          <section className={cardClass}><h2 className="font-bold text-slate-900">Kaynak ve eşleşme</h2><dl className="mt-3 space-y-2 text-sm"><div className="flex justify-between gap-3"><dt className="text-slate-500">Kaynak CV</dt><dd className="text-right font-medium">{selectedRecord.sourceSnapshot.fileName || 'Kaynak CV'}</dd></div>{selectedRecord.jobSnapshot && <><div className="flex justify-between gap-3"><dt className="text-slate-500">İlan</dt><dd className="text-right font-medium">{selectedRecord.jobSnapshot.title}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Deterministik uyum</dt><dd className="text-right font-medium">{selectedRecord.jobSnapshot.deterministicMatch?.score == null ? 'Hesaplanamadı' : `%${selectedRecord.jobSnapshot.deterministicMatch.score}`}</dd></div></>}</dl></section>
        </div>
      </div> : selectedRecord.status !== 'FAILED' && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Bu CV sürümünde görüntülenecek içerik bulunmuyor.</div>}
      <ConfirmModal
        isOpen={Boolean(pendingReviewAction)}
        title={pendingReviewAction?.action === 'archive' ? "CV'yi Arşivle" : "CV'yi Onayla"}
        description={pendingReviewAction?.action === 'archive' ? 'Bu CV sürümünü arşivlemek istediğinizi doğruluyor musunuz?' : 'Bu CV’yi gözden geçirip onayladığınızı doğruluyor musunuz?'}
        confirmText={pendingReviewAction?.action === 'archive' ? 'Evet, Arşivle' : 'Evet, Onayla'}
        isLoading={Boolean(pendingReviewAction && updatingStatus === pendingReviewAction.record.id)}
        onCancel={() => setPendingReviewAction(null)}
        onConfirm={async () => {
          if (!pendingReviewAction) return;
          await changeReviewStatus(pendingReviewAction.record, pendingReviewAction.action);
          setPendingReviewAction(null);
        }}
      />
    </div>;
  }

  return <div className="space-y-7">
    <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-brand-700">İş Arayan Araçları</p><h1 className="mt-1 text-3xl font-extrabold text-slate-950">CV Stüdyosu</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Analiz edilmiş CV’lerinizden genel veya iş ilanına özel yeni sürümler oluşturun, düzenleyin ve onaylayın.</p></div><Button variant="outline" onClick={() => void loadData()} leftIcon={<RefreshCw className="h-4 w-4" />}>Yenile</Button></header>

    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
    {(sourceError || jobsError) && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{sourceError && <p>{sourceError}</p>}{jobsError && <p>{jobsError}</p>}<Button size="sm" variant="outline" className="mt-2" onClick={() => void loadData()}>Listeleri yeniden yükle</Button></div>}
    {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}

    <section className="grid gap-4 xl:grid-cols-2">
      <div className={cardClass}>
        <div className="flex items-start gap-3"><div className="rounded-xl bg-brand-50 p-2.5 text-brand-700"><FileText className="h-5 w-5" /></div><div><h2 className="font-bold text-slate-900">Genel CV taslağı</h2><p className="mt-1 text-sm leading-5 text-slate-600">Kaynak CV analizindeki bilgileri genel, düzenlenebilir bir taslağa aktarın.</p></div></div>
        <label className="mt-5 block text-xs font-semibold text-slate-700">Kaynak CV<select className={`${selectClass} mt-1`} value={sourceCVId} onChange={event => setSourceCVId(event.target.value)} disabled={!sourceCVs.length}><option value="">{sourceCVs.length ? 'Kaynak CV seçin' : sourceError ? 'Kaynak CV yüklenemedi' : 'Tamamlanmış analizli CV bulunamadı'}</option>{sourceCVs.map(cv => <option key={cv.id} value={cv.id}>{cv.fileName} · {dateLabel(cv.uploadedAt)}</option>)}</select></label>
        <p className="mt-2 text-xs text-slate-500">Gemini veya başka bir AI servisi çağrılmaz; kaynakta olmayan bilgi eklenmez.</p>
        <Button className="mt-4 w-full sm:w-auto" onClick={() => void createTemplate(false)} isLoading={creating === 'general'} disabled={!sourceCVId || creating !== null} leftIcon={<FilePlus2 className="h-4 w-4" />}>Genel CV taslağı oluştur</Button>
      </div>

      <div className={cardClass}>
        <div className="flex items-start gap-3"><div className="rounded-xl bg-violet-50 p-2.5 text-violet-700"><FileText className="h-5 w-5" /></div><div><h2 className="font-bold text-slate-900">İlana özel CV taslağı</h2><p className="mt-1 text-sm leading-5 text-slate-600">Deterministik eşleşmeyle CV’de kanıtı bulunan ilgili beceri ve deneyimleri öne alın.</p></div></div>
        <label className="mt-5 block text-xs font-semibold text-slate-700">Kaynak CV<select className={`${selectClass} mt-1`} value={sourceCVId} onChange={event => setSourceCVId(event.target.value)} disabled={!sourceCVs.length}><option value="">{sourceCVs.length ? 'Kaynak CV seçin' : 'Tamamlanmış analizli CV bulunamadı'}</option>{sourceCVs.map(cv => <option key={cv.id} value={cv.id}>{cv.fileName} · {dateLabel(cv.uploadedAt)}</option>)}</select></label>
        <label className="mt-3 block text-xs font-semibold text-slate-700">Aktif iş ilanı<select className={`${selectClass} mt-1`} value={jobId} onChange={event => setJobId(event.target.value)} disabled={!availableJobs.length}><option value="">{availableJobs.length ? 'İlan seçin' : jobsError ? 'İlan listesi yüklenemedi' : 'Aktif ilan bulunamadı'}</option>{availableJobs.map(job => <option key={job.id} value={job.id}>{job.title} · {job.company?.name || 'Şirket'}{job.isExternal ? ` (${job.platform || 'Dış Portal'}${job.matchScore != null ? ` · %${job.matchScore} uyum` : ''})` : ` · ${job.location}`}</option>)}</select></label>
        <p className="mt-2 text-xs text-slate-500">İlanın istediği fakat CV’de bulunmayan beceriler taslağa eklenmez.</p>
        <Button className="mt-4 w-full sm:w-auto" onClick={() => void createTemplate(true)} isLoading={creating === 'job'} disabled={!sourceCVId || !jobId || creating !== null} leftIcon={<FilePlus2 className="h-4 w-4" />}>{creating === 'job' ? 'Gemini ilan odaklı CV hazırlıyor…' : 'İlana özel taslak oluştur'}</Button>
      </div>
    </section>

    <section className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-xl font-bold text-slate-950">CV’lerim</h2><p className="text-sm text-slate-500">Yalnızca hesabınızdan API ile getirilen CV sürümleri.</p></div><span className="text-xs text-slate-500">{records.length} sürüm</span></div>
      {loading ? <div className="rounded-2xl bg-white p-8 text-sm text-slate-500">CV sürümleri yükleniyor…</div>
        : records.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center"><FileText className="mx-auto h-8 w-8 text-slate-400" /><h3 className="mt-3 font-bold text-slate-800">Henüz oluşturulmuş CV sürümünüz yok</h3><p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Üstteki seçeneklerden analiz edilmiş kaynak CV’nizle yeni bir taslak başlatabilirsiniz.</p><Link to="/seeker/cv-analysis" className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:underline">CV analizlerime git</Link></div>
          : <div className="grid gap-4 xl:grid-cols-2">{records.map(record => <article key={record.id} className={cardClass}>
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-bold text-slate-950">{record.title}</h3><p className="mt-1 text-xs text-slate-500">{record.type === 'JOB_TAILORED' || record.type === 'JOB_TEMPLATE' ? record.jobSnapshot?.title || 'İlana özel CV' : record.type === 'GENERAL_TEMPLATE' ? 'Genel CV taslağı' : 'Genel optimize CV'}</p></div><span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">v{record.version}</span></div>
            <div className="mt-3 flex flex-wrap gap-2"><Badge variant={generationVariant(record.status)}>{generationStatusLabels[record.status] || 'Durum bilinmiyor'}</Badge><Badge variant={reviewVariant(record.reviewStatus)}>{reviewStatusLabels[record.reviewStatus] || 'İnceleme durumu bilinmiyor'}</Badge>{(record.type === 'JOB_TAILORED' || record.type === 'JOB_TEMPLATE') && <Badge variant="info">İlana özel</Badge>}{(record.type === 'GENERAL_TEMPLATE' || record.type === 'JOB_TEMPLATE') && <Badge variant="info">AI kullanılmadı</Badge>}</div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><Clock3 className="h-3.5 w-3.5" />{dateLabel(record.createdAt)}</p>
            {record.status === 'FAILED' && record.errorMessage && <p className="mt-2 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{record.errorMessage}</p>}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <Button size="sm" variant="outline" onClick={() => navigate(`/seeker/cv-studio/${record.id}`)} leftIcon={<Eye className="h-3.5 w-3.5" />}>Görüntüle</Button>
              {record.jobId ? <Link to={`/jobs/${record.jobId}`}><Button size="sm">İlana başvur</Button></Link> : record.jobSnapshot?.externalUrl && <a href={record.jobSnapshot.externalUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">İlan kaynağına git</Button></a>}
              {record.status === 'COMPLETED' && record.reviewStatus === 'DRAFT' && <Button size="sm" variant="outline" onClick={() => navigate(`/seeker/cv-studio/${record.id}?edit=1`)} leftIcon={<Pencil className="h-3.5 w-3.5" />}>Düzenle</Button>}
              {record.status === 'COMPLETED' && record.reviewStatus === 'DRAFT' && <Button size="sm" onClick={() => void changeReviewStatus(record, 'approve')} isLoading={updatingStatus === record.id} leftIcon={<Check className="h-3.5 w-3.5" />}>Onayla</Button>}
              {record.status === 'COMPLETED' && record.reviewStatus !== 'ARCHIVED' && <Button size="sm" variant="ghost" onClick={() => void changeReviewStatus(record, 'archive')} isLoading={updatingStatus === record.id} leftIcon={<Archive className="h-3.5 w-3.5" />}>Arşivle</Button>}
            </div>
          </article>)}</div>}
    </section>
  </div>;
};
