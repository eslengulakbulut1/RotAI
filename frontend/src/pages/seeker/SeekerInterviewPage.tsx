import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { InterviewSession } from '../../types';
import { Button } from '../../components/common/Button';

const remainingTime = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};
const technicalCategoryLabels: Record<string, string> = {
  CV_PROJECT_DEEP_DIVE: 'CV Projesi Derinleştirme',
  CORE_SOFTWARE_ENGINEERING: 'Çekirdek Yazılım Mühendisliği',
  Teknik: 'Teknik', Senaryo: 'Senaryo', 'Deneyim/Proje': 'Deneyim / Proje', 'Eksik Beceri': 'Eksik Beceri'
};

export const SeekerInterviewPage: React.FC = () => {
  const { id = '' } = useParams();
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [serverOffset, setServerOffset] = useState(0);
  const [now, setNow] = useState(Date.now());
  const questionStartedAt = useRef(Date.now());
  const expiryHandled = useRef(false);
  const [checkingExpiry, setCheckingExpiry] = useState(false);

  const load = async () => {
    const value = await api.interviews.getById(id) as InterviewSession;
    setSession(value);
    if (value.serverNow) setServerOffset(new Date(value.serverNow).getTime() - Date.now());
    const firstUnanswered = value.questions.findIndex(question => !question.response?.answer);
    setIndex(firstUnanswered < 0 ? Math.max(0, value.questions.length - 1) : firstUnanswered);
    setAnswer(value.questions[firstUnanswered < 0 ? Math.max(0, value.questions.length - 1) : firstUnanswered]?.response?.answer || '');
  };
  useEffect(() => { let active = true; setLoading(true); api.interviews.getById(id).then((value: InterviewSession) => { if (active) { setSession(value); if (value.serverNow) setServerOffset(new Date(value.serverNow).getTime() - Date.now()); const first = value.questions.findIndex(question => !question.response?.answer); const next = first < 0 ? Math.max(0, value.questions.length - 1) : first; setIndex(next); setAnswer(value.questions[next]?.response?.answer || ''); } }).catch((err: any) => { if (active) setError(err.message || 'Mülakat yüklenemedi.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [id]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);

  const activeQuestion = session?.questions[index];
  const deadline = useMemo(() => session?.startedAt ? Math.min(new Date(session.startedAt).getTime() + session.timeLimitSeconds * 1000, new Date(session.deadlineAt).getTime()) : new Date(session?.deadlineAt || 0).getTime(), [session]);
  const timeLeft = deadline - (now + serverOffset);
  useEffect(() => {
    if (session?.status !== 'IN_PROGRESS' || timeLeft > 0 || expiryHandled.current) return;
    expiryHandled.current = true;
    setCheckingExpiry(true);
    void (async () => {
      try { await api.interviews.submit(id); } catch { /* Expired or incomplete sessions are resolved from server state below. */ }
      try { await load(); } catch (err: any) { setError(err.message || 'Mülakat sonucu kontrol edilemedi.'); }
      finally { setCheckingExpiry(false); }
    })();
  }, [id, session?.status, timeLeft]);
  const saveCurrent = async () => {
    if (!session || !activeQuestion || !answer.trim()) return;
    const saved = await api.interviews.saveResponse(session.id, activeQuestion.id, answer.trim());
    const updated = { ...activeQuestion, response: { answer: answer.trim(), submittedAt: saved.submittedAt, durationSeconds: saved.durationSeconds } };
    setSession(current => current ? { ...current, questions: current.questions.map(question => question.id === updated.id ? updated : question) } : current);
  };
  const begin = async () => { setWorking(true); setError(''); try { const value = await api.interviews.start(id) as InterviewSession; setSession(value); if (value.serverNow) setServerOffset(new Date(value.serverNow).getTime() - Date.now()); setAnswer(value.questions[index]?.response?.answer || ''); questionStartedAt.current = Date.now(); } catch (err: any) { setError(err.message || 'Mülakat başlatılamadı.'); } finally { setWorking(false); } };
  const next = async () => { setWorking(true); setError(''); try { await saveCurrent(); if (session && index < session.questions.length - 1) { const nextIndex = index + 1; const nextQuestion = session.questions[nextIndex]; if (!nextQuestion.response?.answer) await api.interviews.startQuestion(session.id, nextQuestion.id); setIndex(nextIndex); setAnswer(nextQuestion.response?.answer || ''); questionStartedAt.current = Date.now(); } } catch (err: any) { setError(err.message || 'Yanıt kaydedilemedi.'); } finally { setWorking(false); } };
  const submit = async () => { setWorking(true); setError(''); try { await saveCurrent(); await api.interviews.submit(id); await load(); } catch (err: any) { setError(err.message || 'Mülakat teslim edilemedi.'); } finally { setWorking(false); } };

  if (loading) return <div className="rounded-2xl bg-white p-8 text-sm text-slate-500">Mülakat yükleniyor…</div>;
  if (error && !session) return <div role="alert" className="rounded-xl bg-rose-50 p-5 text-rose-700">{error}<div className="mt-4"><Link to="/seeker/applications"><Button variant="outline">Başvurularıma dön</Button></Link></div></div>;
  if (!session) return null;
  if (session.status === 'SUBMITTED') return <div className="space-y-5"><section className="rounded-2xl border bg-white p-8 space-y-4"><h1 className="text-2xl font-bold">Mülakat tamamlandı</h1><p className="text-sm text-slate-600">Yanıtlarınız kaydedildi. Değerlendirme kriterlerini aşağıda inceleyebilirsiniz.</p><Link to="/seeker/applications"><Button variant="outline">Başvurularıma dön</Button></Link></section><div className="space-y-4">{session.questions.map((question, questionIndex) => <section key={question.id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">{technicalCategoryLabels[question.category] || question.competency}</span>{question.rubric?.difficulty && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{question.rubric.difficulty}</span>}</div><h2 className="mt-3 font-semibold text-slate-900">{questionIndex + 1}. {question.prompt}</h2>{question.response?.answer && <div className="mt-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700"><p className="mb-1 text-xs font-semibold uppercase text-slate-500">Yanıtınız</p>{question.response.answer}</div>}{question.rubric?.expected_key_points && <div className="mt-4"><p className="text-sm font-semibold text-slate-800">Değerlendirme Kriterleri / Beklenen Teknik Noktalar</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{question.rubric.expected_key_points.map(point => <li key={point}>{point}</li>)}</ul></div>}</section>)}</div></div>;
  if (session.status === 'EXPIRED' || session.status === 'CANCELLED') return <div className="rounded-2xl border bg-white p-8 space-y-4"><h1 className="text-2xl font-bold">{session.status === 'EXPIRED' ? 'Mülakat süresi doldu' : 'Mülakat iptal edildi'}</h1><Link to="/seeker/applications"><Button variant="outline">Başvurularıma dön</Button></Link></div>;
  if (timeLeft <= 0 && session.status === 'IN_PROGRESS') return <div role="status" className="rounded-2xl border bg-white p-8 space-y-4"><h1 className="text-2xl font-bold">Süre tamamlandı</h1><p className="text-sm text-slate-600">{checkingExpiry ? 'Mülakat otomatik olarak teslim ediliyor ve sunucudaki durumu kontrol ediliyor…' : 'Mülakat sonucu kontrol ediliyor…'}</p>{error && <p role="alert" className="text-rose-700">{error}</p>}</div>;

  return <div className="mx-auto max-w-3xl space-y-5">
    <header className="rounded-2xl bg-white p-6 border"><p className="text-xs font-bold uppercase text-indigo-600">Online mülakat</p><h1 className="mt-1 text-2xl font-extrabold">{session.job?.title || 'Mülakat'}</h1><p className="mt-1 text-sm text-slate-500">{session.job?.company?.name || 'İşveren'} · {session.questions.length} soru</p></header>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {session.status === 'INVITED' ? <section className="rounded-2xl border bg-white p-6 space-y-4"><h2 className="text-lg font-bold">Başlamadan önce</h2><ul className="list-disc space-y-2 pl-5 text-sm text-slate-600"><li>Toplam süre {Math.round(session.timeLimitSeconds / 60)} dakikadır ve başladığınızda geri sayım başlar.</li><li>Davet son tarihi: {new Date(session.deadlineAt).toLocaleString('tr-TR')}.</li><li>Her soruya yanıt verip son ekranda mülakatı teslim edin.</li><li>Yanıtlarınız otomatik olarak işverene iletilir.</li></ul><Button onClick={() => void begin()} disabled={working}>{working ? 'Başlatılıyor…' : 'Mülakata başla'}</Button></section> : activeQuestion && <section className="rounded-2xl border bg-white p-6 space-y-5">
      <div className="flex items-center justify-between"><p className="text-sm font-semibold">Soru {index + 1} / {session.questions.length}</p><p className={`font-mono text-lg font-bold ${timeLeft < 60000 ? 'text-rose-600' : 'text-slate-700'}`} aria-live="polite">{remainingTime(timeLeft)}</p></div>
      <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-indigo-600 transition-all" style={{ width: `${((index + 1) / session.questions.length) * 100}%` }} /></div>
      <div className="space-y-2"><div className="flex flex-wrap items-center gap-2">{technicalCategoryLabels[activeQuestion.category] && <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">{technicalCategoryLabels[activeQuestion.category]}</span>}{activeQuestion.rubric?.difficulty && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{activeQuestion.rubric.difficulty}</span>}<p className="text-xs font-semibold uppercase text-indigo-600">{activeQuestion.competency}</p></div><h2 className="text-xl font-bold leading-8">{activeQuestion.prompt}</h2></div>
      {session.discoveredJobId && (activeQuestion.rubric?.expectedFocus || activeQuestion.rubric?.expected_key_points?.length) ? <details className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950"><summary className="cursor-pointer font-semibold">Güçlü bir yanıtta değinilebilecek noktalar</summary>{activeQuestion.rubric.expectedFocus && <p className="mt-3 text-emerald-900">{activeQuestion.rubric.expectedFocus}</p>}{activeQuestion.rubric.expected_key_points?.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-emerald-900">{activeQuestion.rubric.expected_key_points.map(point => <li key={point}>{point}</li>)}</ul> : null}</details> : null}
      <textarea className="min-h-48 w-full rounded-xl border border-slate-300 p-4 text-sm leading-6 focus:border-indigo-500 focus:outline-none" value={answer} onChange={event => setAnswer(event.target.value)} placeholder="Yanıtınızı buraya yazın…" maxLength={12000} />
      <div className="flex flex-wrap justify-between gap-3"><Button variant="outline" disabled={working || index === 0} onClick={() => { const previous = index - 1; setIndex(previous); setAnswer(session.questions[previous]?.response?.answer || ''); questionStartedAt.current = Date.now(); }}>Önceki soru</Button>{index < session.questions.length - 1 ? <Button onClick={() => void next()} disabled={working || !answer.trim()}>{working ? 'Kaydediliyor…' : 'Yanıtla ve devam et'}</Button> : <Button onClick={() => void submit()} disabled={working || !answer.trim()}>{working ? 'Teslim ediliyor…' : 'Mülakatı teslim et'}</Button>}</div>
    </section>}
  </div>;
};
