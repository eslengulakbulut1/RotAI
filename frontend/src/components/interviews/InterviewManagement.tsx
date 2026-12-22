import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { InterviewSession } from '../../types';
import { Button } from '../common/Button';
import { useData } from '../../context/DataContext';

type Decision = 'ACCEPTED' | 'REJECTED';
type Props = { applicationId: string; applicationStatus: string; onSessionsChange?: (sessions: InterviewSession[]) => void; onStatusChange?: (status: Decision) => Promise<void> | void; hideDecisionActions?: boolean };

export const InterviewManagement: React.FC<Props> = ({ applicationId, applicationStatus, onSessionsChange, onStatusChange, hideDecisionActions = false }) => {
  const { showToast } = useData();
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [questionCount, setQuestionCount] = useState(5);
  const [minutes, setMinutes] = useState(30);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState('');
  const [evaluationId, setEvaluationId] = useState('');
  const [questionScores, setQuestionScores] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    try { const result = await api.applications.getInterviews(applicationId) as InterviewSession[]; setSessions(result); onSessionsChange?.(result); }
    catch (error: any) { showToast(error.message || 'Mülakat bilgileri alınamadı.', 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [applicationId]);

  const sendInvite = async () => {
    setSending(true);
    try { await api.applications.createInterview(applicationId, questionCount, minutes); showToast('Online mülakat daveti gönderildi.', 'success'); await load(); }
    catch (error: any) { showToast(error.message || 'Mülakat daveti gönderilemedi.', 'error'); }
    finally { setSending(false); }
  };

  const editEvaluation = (session: InterviewSession) => {
    setEvaluationId(session.id); setNotes(session.employerNotes || '');
    setQuestionScores(Object.fromEntries(session.questions.map(question => [question.id, question.response?.employerScore == null ? '' : String(question.response.employerScore)])));
  };

  const scoreValues = Object.values(questionScores).filter(value => value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 100).map(Number);
  const average = scoreValues.length ? Math.round(scoreValues.reduce((sum, value) => sum + value, 0) / scoreValues.length) : null;
  const activeSession = sessions.find(session => session.id === evaluationId);
  const hasOpenInterview = sessions.some(session => session.status !== 'CANCELLED');
  const allQuestionsScored = !!activeSession && activeSession.questions.length > 0 && activeSession.questions.every(question => questionScores[question.id] !== '' && Number.isInteger(Number(questionScores[question.id])) && Number(questionScores[question.id]) >= 0 && Number(questionScores[question.id]) <= 100);

  const saveEvaluation = async (decision?: Decision) => {
    if (!activeSession) return;
    const scoredQuestions = activeSession.questions.flatMap(question => {
      const value = questionScores[question.id];
      return value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 100 ? [{ questionId: question.id, score: Number(value) }] : [];
    });
    if (decision && !allQuestionsScored) { showToast('Karar vermeden önce her soruya 0–100 arası puan girin.', 'error'); return; }
    setSaving(true);
    try {
      await api.interviews.evaluate(activeSession.id, average ?? activeSession.employerScore ?? null, notes || null, scoredQuestions);
      if (decision) {
        await api.applications.updateStatus(applicationId, decision);
        await onStatusChange?.(decision);
      }
      showToast(decision === 'ACCEPTED' ? 'Aday kabul edildi ve değerlendirme kaydedildi.' : decision === 'REJECTED' ? 'Aday için olumsuz karar kaydedildi.' : 'Mülakat değerlendirmesi kaydedildi.', 'success');
      setEvaluationId(''); await load();
    } catch (error: any) { showToast(error.message || 'Değerlendirme kaydedilemedi.', 'error'); }
    finally { setSaving(false); }
  };

  const decisionLabel: Record<Decision, string> = { ACCEPTED: 'Kabul Et', REJECTED: 'Olumsuz' };
  const statusText = (status: string) => status === 'SUBMITTED' ? 'Yanıtlandı · Değerlendir' : status === 'IN_PROGRESS' ? 'Mülakat sürüyor' : status === 'EXPIRED' ? 'Mülakat süresi doldu' : status === 'CANCELLED' ? 'Mülakat iptal edildi' : 'Mülakat Bekleniyor';

  return <section className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-4">
    <div><h3 className="font-bold text-slate-900">Online mülakat</h3><p className="mt-1 text-xs text-slate-600">Sorular adayın doğrulanmış CV kanıtları ve ilan gereksinimlerine göre hazırlanır.</p></div>
    {['SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED'].includes(applicationStatus) && !hasOpenInterview && <div className="flex flex-wrap items-end gap-3">
      <label className="text-xs text-slate-600">Soru sayısı<select className="mt-1 block rounded-lg border bg-white px-2 py-2" value={questionCount} onChange={event => setQuestionCount(Number(event.target.value))}>{[3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <label className="text-xs text-slate-600">Süre (dakika)<select className="mt-1 block rounded-lg border bg-white px-2 py-2" value={minutes} onChange={event => setMinutes(Number(event.target.value))}>{[10,15,20,30,45,60,90].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <Button variant="primary" size="sm" disabled={sending} onClick={() => void sendInvite()}>{sending ? 'Sorular hazırlanıyor…' : 'Online Mülakat Gönder'}</Button>
    </div>}
    {loading ? <p className="text-sm text-slate-500">Mülakatlar yükleniyor…</p> : sessions.map(session => <article key={session.id} className="space-y-3 rounded-lg border bg-white p-3">
      <div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{statusText(session.status)}</strong><span className="text-xs text-slate-500">{session.questions.length} soru · {Math.round(session.timeLimitSeconds / 60)} dk · Son tarih {new Date(session.deadlineAt).toLocaleString('tr-TR')}</span></div>
      {session.questions.map(question => <div key={question.id} className="border-t pt-2"><p className="text-sm font-medium">{question.position + 1}. {question.prompt}</p><p className="mt-1 text-xs text-slate-500">{question.competency} · Yanıt süresi: {question.response?.durationSeconds ?? '—'} sn</p><p className="mt-1 whitespace-pre-wrap text-sm">{question.response?.answer || 'Henüz yanıtlanmadı'}</p>{session.status === 'SUBMITTED' && evaluationId === session.id && <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-slate-700">Soru puanı<input aria-label={`${question.position + 1}. soru puanı`} type="number" min="0" max="100" className="w-20 rounded-lg border px-2 py-1.5" value={questionScores[question.id] ?? ''} onChange={event => setQuestionScores(current => ({ ...current, [question.id]: event.target.value }))} /></label>}</div>)}
      {session.status === 'SUBMITTED' && <div className="space-y-2 border-t pt-3"><p className="text-xs text-slate-600">Mülakat skoru: <strong className="text-slate-900">{session.employerScore ?? 'Henüz puanlanmadı'}{session.employerScore != null ? '/100' : ''}</strong>{session.employerNotes && ` · ${session.employerNotes}`}</p>
        {evaluationId !== session.id ? <Button size="sm" variant="outline" onClick={() => editEvaluation(session)}>Sonuçları Gör / Değerlendir</Button> : <div className="space-y-3"><p className="text-sm font-semibold text-indigo-800">Genel ortalama: {average == null ? '—' : `${average}/100`}</p><textarea aria-label="İşveren değerlendirme notu" className="w-full rounded-lg border p-2 text-sm" rows={3} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Yalnızca işveren panelinde görünen özel not"/><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={saving} onClick={() => void saveEvaluation()}>{saving ? 'Kaydediliyor…' : 'Değerlendirmeyi kaydet'}</Button>{!hideDecisionActions && <><Button size="sm" variant="outline" disabled={saving || !allQuestionsScored} onClick={() => void saveEvaluation('ACCEPTED')}>Kabul Et (ACCEPTED)</Button><Button size="sm" variant="danger" disabled={saving || !allQuestionsScored} onClick={() => void saveEvaluation('REJECTED')}>Olumsuz (REJECTED)</Button></>}<Button size="sm" variant="ghost" onClick={() => setEvaluationId('')}>Kapat</Button></div></div>}
      </div>}
    </article>)}
    {!loading && !sessions.length && <p className="text-sm text-slate-500">Henüz online mülakat gönderilmedi.</p>}
  </section>;
};
