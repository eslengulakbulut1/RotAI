import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { UserNotification } from '../../types';

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const refresh = useCallback(async () => {
    try {
      const result = await api.notifications.getAll();
      setItems(result.items || []); setUnreadCount(result.unreadCount || 0); setError('');
    } catch (err: any) { setError(err.message || 'Bildirimler yüklenemedi.'); }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30000);
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', onFocus); };
  }, [refresh]);

  const openNotification = async (item: UserNotification) => {
    if (!item.isRead) {
      try { await api.notifications.markRead(item.id); setItems(current => current.map(row => row.id === item.id ? { ...row, isRead: true } : row)); setUnreadCount(count => Math.max(0, count - 1)); }
      catch { /* Navigation remains available if marking read fails. */ }
    }
    setOpen(false);
    if (item.type === 'INTERVIEW_SUBMITTED') {
      try {
        const applications = await api.applications.getAll();
        const title = item.message.match(/^(.*?) ilanındaki aday/)?.[1]?.trim();
        const candidates = (applications as any[]).filter(application => !title || application.job?.title === title);
        const details = await Promise.allSettled(candidates.map(async application => ({ application, sessions: await api.applications.getInterviews(application.id) })));
        const submitted = details.flatMap(result => result.status === 'fulfilled' ? result.value.sessions.filter((session: any) => session.status === 'SUBMITTED').map((session: any) => ({ application: result.value.application, session })) : []);
        submitted.sort((a, b) => Math.abs(new Date(a.session.submittedAt || a.session.invitedAt).getTime() - new Date(item.createdAt).getTime()) - Math.abs(new Date(b.session.submittedAt || b.session.invitedAt).getTime() - new Date(item.createdAt).getTime()));
        const target = submitted[0]?.application;
        if (target?.jobId) { navigate(`/employer/candidate-management?jobId=${encodeURIComponent(target.jobId)}&applicationId=${encodeURIComponent(target.id)}`); return; }
      } catch { /* Keep the notification's existing route as a fallback. */ }
    }
    if (item.link) navigate(item.link);
  };

  const markAll = async () => {
    try { await api.notifications.markAllRead(); setItems(current => current.map(item => ({ ...item, isRead: true }))); setUnreadCount(0); }
    catch (err: any) { setError(err.message || 'Bildirimler güncellenemedi.'); }
  };

  return <div className="relative">
    <button type="button" aria-label={`Bildirimler, ${unreadCount} okunmamış`} aria-expanded={open} onClick={() => { setOpen(value => !value); if (!open) void refresh(); }} className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900">
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <>
      <button aria-label="Bildirim listesini kapat" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
      <section className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <header className="flex items-center justify-between border-b px-4 py-3"><div><h2 className="text-sm font-bold text-slate-900">Bildirimler</h2><p className="text-xs text-slate-500">{unreadCount} okunmamış</p></div><button type="button" onClick={() => void markAll()} disabled={!unreadCount} className="flex items-center gap-1 text-xs font-semibold text-brand-700 disabled:text-slate-400"><CheckCheck className="h-4 w-4"/>Tümünü okundu işaretle</button></header>
        {error && <p role="alert" className="px-4 py-2 text-xs text-rose-700">{error}</p>}
        <div className="max-h-96 overflow-y-auto">
          {items.length ? items.map(item => <button key={item.id} type="button" onClick={() => void openNotification(item)} className={`block w-full border-b px-4 py-3 text-left last:border-0 hover:bg-slate-50 ${item.isRead ? 'bg-white' : 'bg-brand-50/70'}`}>
            <div className="flex items-start gap-2"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.isRead ? 'bg-transparent' : 'bg-brand-600'}`} /><span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{item.title}</span><span className="mt-0.5 block text-xs leading-5 text-slate-600">{item.message}</span><span className="mt-1 block text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleString('tr-TR')}</span></span></div>
          </button>) : !error && <p className="px-4 py-8 text-center text-sm text-slate-500">Henüz bildiriminiz yok.</p>}
        </div>
      </section>
    </>}
  </div>;
};
