import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Loader2, Sparkles, Target } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { api } from '../../services/api';
import { employmentLabels, workTypeLabels, skillImportanceLabels, enumLabel } from '../../services/mappers';

type Job = {
  id: string; title: string; description: string; experienceLevel: string; employmentType: string;
  location: string; workType: string; company?: { name?: string; logo?: string | null };
  jobSkills?: Array<{ skill: { name: string }; importance?: string; requiredLevel?: string }>;
};
type MatchAnalysis = {
  score: number | null;
  categoryScores?: { technicalSkills: number | null; experience: number | null; education: number | null; projectsAndCertificates: number | null };
  matchedSkills: Array<{ name: string; cvEvidence: string; requirement?: string; importance?: string; requirementSource?: string; evidenceSources?: Array<{ source: string; title?: string; evidence: string }> }>;
  unverifiedSkills: Array<{ name: string; status: string; reason?: string; suggestion?: string; importance?: string; requirement?: string; requirementSource?: string; requirementType?: string }>;
  missingRequiredSkills?: Array<{ name: string }>;
  missingPreferredSkills?: Array<{ name: string }>;
  experienceAssessment: string; educationAssessment: string; certificateAssessment: string;
  strengths: string[]; weaknesses: string[]; recommendations: string[]; rationale: string;
  scoreBreakdown?: { matchedWeight: number; totalWeight: number; matchedCount: number; requirementCount: number; structuredRequirementCount?: number; descriptionRequirementCount?: number; weights: { HIGH: number; MEDIUM: number; LOW: number } };
  domainMismatch?: { isMismatch: boolean; candidateDomain: string | null; jobDomain: string | null; message: string | null };
};

const evidenceLabel: Record<string, string> = {
  CV_SKILL: 'CV becerisi', PROJECT_TECHNOLOGY: 'Proje teknolojisi', PROJECT_DESCRIPTION: 'Proje açıklaması',
  PROJECT_SOURCE: 'Proje kaynak metni', EXPERIENCE_DESCRIPTION: 'Deneyim açıklaması', EXPERIENCE_SOURCE: 'Deneyim kaynak metni',
  EDUCATION: 'Eğitim bilgisi', CERTIFICATE: 'Sertifika', CV_ANALYSIS: 'CV analizi'
};

export const MatchAnalysisPage: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [analyses, setAnalyses] = useState<Record<string, MatchAnalysis>>({});
  const [loadingJob, setLoadingJob] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cvReady, setCvReady] = useState<boolean | null>(null);
  const [aiStatus, setAiStatus] = useState<Record<string, string>>({});
  const [jobsLoadFailed, setJobsLoadFailed] = useState(false);
  const [matchesLoadWarning, setMatchesLoadWarning] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.jobs.getAll(), api.matches.getAll(), api.cv.getLatest()]).then(([jobResult, matchResult, cvResult]) => {
      if (!active) return;
      if (jobResult.status === 'fulfilled') setJobs(jobResult.value);
      else { setJobsLoadFailed(true); setError('Aktif ilanlar yüklenemedi. Lütfen sayfayı yenileyin.'); }
      if (matchResult.status === 'fulfilled') {
        setMatchesLoadWarning(null);
        setAnalyses(Object.fromEntries(matchResult.value.filter((match: any) => match.analysis).map((match: any) => [match.jobId, { ...match.analysis, scoreBreakdown: match.scoreBreakdown }])));
        setAiStatus(Object.fromEntries(matchResult.value.filter((match: any) => match.analysis).map((match: any) => [match.jobId, match.aiStatus])));
      } else setMatchesLoadWarning('Kayıtlı uyum analizleri yüklenemedi. Bu oturumda yeni analiz yapabilirsiniz; sayfayı yenileyerek tekrar deneyin.');
      setCvReady(cvResult.status === 'fulfilled' && cvResult.value?.analysisStatus === 'COMPLETED');
    }).finally(() => { if (active) setPageLoading(false); });
    return () => { active = false; };
  }, []);

  const analyze = async (jobId: string) => {
    setLoadingJob(jobId); setError(null);
    try {
      const result = await api.matches.analyze(jobId);
      if (result?.analysis) {
        setAnalyses(previous => ({ ...previous, [jobId]: { ...result.analysis, scoreBreakdown: result.scoreBreakdown } }));
        setAiStatus(previous => ({ ...previous, [jobId]: result.aiStatus || 'unavailable' }));
      }
      else throw new Error('Analiz sonucu beklenen biçimde dönmedi.');
    } catch (err: any) {
      setError(err.message || 'Uyum analizi tamamlanamadı.');
    } finally { setLoadingJob(null); }
  };

  return <div className="space-y-8">
    <header className="border-b border-slate-200 pb-6">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold mb-2"><Target className="w-3.5 h-3.5" /> CV ve ilan karşılaştırması</div>
      <h1 className="text-3xl font-extrabold text-slate-900">İş İlanına Göre Uyum Analizi</h1>
      <p className="text-slate-500 text-sm mt-1">Bu değerlendirme temel CV raporunuzdan ayrı yapılır. CV'de belirtilmeyen beceriler, sahip olmadığınız anlamına gelmez.</p>
    </header>

    {error && <div role="alert" className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm text-rose-800 flex gap-2"><AlertCircle className="w-5 h-5 shrink-0" />{error}</div>}
    {matchesLoadWarning && <div role="status" className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900 flex gap-2"><Info className="w-5 h-5 shrink-0" />{matchesLoadWarning}</div>}
    {cvReady === false && <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">Uyum analizi için tamamlanmış bir CV analizi gerekli. <Link className="font-semibold underline" to="/seeker/cv-analysis">CV analizi sayfasına gidin</Link>.</div>}
    {pageLoading ? <div className="text-sm text-slate-500">İlanlar yükleniyor…</div>
      : jobsLoadFailed ? <div className="bg-white rounded-3xl border border-slate-200 p-8 text-sm text-slate-600">İlan listesi alınamadı. Bağlantınızı kontrol edip sayfayı yenileyin.</div>
      : jobs.length === 0 ? <div className="bg-white rounded-3xl border border-slate-200 p-8 text-sm text-slate-600">Şu anda analiz edilebilecek aktif ilan bulunmuyor.</div>
      : <div className="space-y-5">{jobs.map(job => {
        const busy = loadingJob === job.id;
        const analysis = busy ? undefined : analyses[job.id];
        return <article key={job.id} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div><h2 className="text-lg font-bold text-slate-900">{job.title}</h2><p className="text-xs text-slate-500 mt-1">{job.company?.name || 'Şirket'} · {job.location} · {job.experienceLevel} · {workTypeLabels[job.workType] || job.workType} · {employmentLabels[job.employmentType] || job.employmentType}</p>
              <p className="text-sm text-slate-600 mt-3 whitespace-pre-line">{job.description}</p>
              <div className="flex flex-wrap gap-1.5 mt-3">{job.jobSkills?.map(({ skill, importance }) => <span key={skill.name} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs">{skill.name}{importance ? ` · ${enumLabel(skillImportanceLabels, importance)}` : ''}</span>)}</div>
            </div>
            {analysis && <div className="bg-gradient-to-r from-brand-600 to-indigo-600 text-white px-4 py-2 rounded-2xl flex items-center gap-2"><Sparkles className="w-4 h-4 text-amber-300" /><strong className="text-lg">%{analysis.score} uyum</strong></div>}
          </div>

          {!analysis ? <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"><p className="text-sm text-slate-600">İlan gereksinimlerini son tamamlanmış CV analizinizle karşılaştırın.</p><Button onClick={() => void analyze(job.id)} disabled={busy || cvReady === false} className="inline-flex items-center gap-2">{busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Analiz ediliyor</> : <><Sparkles className="w-4 h-4" /> Uyum analizi yap</>}</Button></div>
            : <div className="space-y-5">
              {aiStatus[job.id] === 'unavailable' && <p className="rounded-xl bg-amber-50 border border-amber-100 p-3 text-xs text-amber-900">Gemini açıklaması şu anda kullanılamadı. Beceri eşleşmesi ve puan yapılandırılmış CV/ilan verilerinden hesaplandı; açıklamalar deterministik yedek değerlendirmedir.</p>}
              <p className="text-xs text-slate-500">Deterministik puan: teknik beceriler %60, deneyim %20, eğitim %10, proje ve sertifika %10. İlanda belirtilmeyen veya CV’de doğrulanamayan alanlar bilinmiyor kabul edilir; iş bulma olasılığı değildir.</p>
              {analysis.domainMismatch?.isMismatch && <div role="alert" className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm"><strong className="block text-base">Alan uyuşmazlığı</strong><p className="mt-1">{analysis.domainMismatch.message || `CV'niz ${analysis.domainMismatch.candidateDomain || 'başka bir'} alanına odaklı, bu ilan ise ${analysis.domainMismatch.jobDomain || 'farklı bir'} alandadır.`} Skor, ilanla ilgili kanıtlar üzerinden hesaplanmıştır.</p></div>}
              {analysis.categoryScores && <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{[['Teknik beceri', analysis.categoryScores.technicalSkills], ['Deneyim', analysis.categoryScores.experience], ['Eğitim', analysis.categoryScores.education], ['Proje/sertifika', analysis.categoryScores.projectsAndCertificates]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-3 text-center"><div className="text-xs text-slate-500">{label}</div><strong className="text-lg">{value == null ? 'Bilinmiyor' : `%${value}`}</strong></div>)}</div>}
              <p className="text-sm text-slate-700">{analysis.rationale}</p>
              {analysis.scoreBreakdown && <p className="text-xs text-slate-500">Teknik beceri ağırlıkları: Yüksek={analysis.scoreBreakdown.weights.HIGH}, Orta={analysis.scoreBreakdown.weights.MEDIUM}, Düşük={analysis.scoreBreakdown.weights.LOW}. Kanıt kaynakları aynı beceri için puanı çoğaltmaz.</p>}
              <div className="grid md:grid-cols-2 gap-4">
                <section className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4"><h3 className="text-sm font-bold text-emerald-900 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> CV'de kanıtlanan beceriler</h3><ul className="mt-3 flex flex-wrap gap-2">{analysis.matchedSkills.map(skill => {
                  const evidence = skill.evidenceSources?.map(source => `${evidenceLabel[source.source] || source.source}${source.title ? ` · ${source.title}` : ''}: ${source.evidence}`).join('\n') || skill.cvEvidence;
                  return <li key={skill.name} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs text-emerald-900"><b>{skill.name}</b><span className="text-emerald-700">{enumLabel(skillImportanceLabels, skill.importance || 'LOW')}</span>{evidence && <button type="button" title={evidence} aria-label={`${skill.name} için CV kanıtını göster`} className="text-emerald-700 hover:text-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"><Info className="h-3.5 w-3.5" /></button>}</li>;
                })}</ul>{!analysis.matchedSkills.length && <p className="mt-2 text-xs text-slate-600">Doğrulanmış eşleşme belirtilmedi.</p>}</section>
                <section className="bg-amber-50 border border-amber-100 rounded-2xl p-4"><h3 className="text-sm font-bold text-amber-900">CV'de doğrulanamayan beceriler</h3><ul className="mt-3 flex flex-wrap gap-2">{analysis.unverifiedSkills.map(skill => <li key={skill.name} className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs text-amber-900"><b>{skill.name}</b><span>{enumLabel(skillImportanceLabels, skill.importance || 'LOW')}</span></li>)}</ul>{!analysis.unverifiedSkills.length && <p className="mt-2 text-xs text-slate-600">İlan becerileri için doğrulanamayan öğe yok.</p>}</section>
              </div>
              <div className="grid md:grid-cols-3 gap-4"><p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><b>Deneyim ve sorumluluklar:</b> {analysis.experienceAssessment}</p><p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><b>Eğitim:</b> {analysis.educationAssessment}</p><p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><b>Sertifikalar:</b> {analysis.certificateAssessment}</p></div>
              {[['Güçlü yönler', analysis.strengths], ['Gelişim alanları', analysis.weaknesses], ['Öneriler', analysis.recommendations]].map(([title, values]) => {
                const items = values as string[];
                if (items.length === 0 && title !== 'Güçlü yönler' && title !== 'Öneriler') return null;
                return <section key={title as string}><h3 className="text-sm font-bold text-slate-900">{title as string}</h3>{items.length ? <ul className="list-disc pl-5 mt-1 space-y-1 text-sm text-slate-700">{items.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="mt-1 text-sm text-slate-500">{analysis.domainMismatch?.isMismatch ? 'Alan uyuşmazlığı nedeniyle bu ilanda öne çıkan bir eşleşme bulunamadı.' : 'Bu bölüm için öne çıkan bir kayıt bulunamadı.'}</p>}</section>;
              })}
              <div className="flex flex-wrap justify-end gap-2"><Link to={`/seeker/cv-studio?jobId=${encodeURIComponent(job.id)}`}><Button variant="outline">Bu İlana Göre CV'mi Optimize Et</Button></Link><Link to={`/jobs/${job.id}`}><Button variant="primary">İlana Başvur</Button></Link><Button variant="outline" onClick={() => void analyze(job.id)} disabled={busy}>{busy ? 'Yeniden analiz ediliyor…' : 'Yeniden analiz et'}</Button></div>
            </div>}
        </article>;
      })}</div>}
    <p className="text-xs text-slate-500">Temel CV analizini tamamlamak veya yenilemek için <Link className="text-brand-700 font-semibold" to="/seeker/cv-analysis">CV analiz sayfasına gidin</Link>.</p>
  </div>;
};
