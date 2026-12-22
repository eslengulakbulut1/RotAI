import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { UserNotification } from '../../types';
import { EmptyState } from '../../components/common/EmptyState';

type Filter = 'all' | 'unread' | 'applications' | 'interviews';
export const EmployerNotificationsPage: React.FC = () => {
  const [items,setItems] = useState<UserNotification[]>([]); const [filter,setFilter] = useState<Filter>('all'); const [loading,setLoading] = useState(true); const [error,setError] = useState(''); const navigate = useNavigate();
  const refresh = async () => { setLoading(true); try { const result = await api.notifications.getAll(); setItems(result.items || []); setError(''); } catch (e: any) { setError(e.message || 'Bildirimler yüklenemedi.'); } finally { setLoading(false); } };
  useEffect(() => { void refresh(); }, []);
  const filtered = useMemo(() => items.filter(item => filter === 'all' || (filter === 'unread' && !item.isRead) || (filter === 'applications' && item.type === 'APPLICATION_STATUS') || (filter === 'interviews' && item.type.startsWith('INTERVIEW_'))),[items,filter]);
  const open = async (item: UserNotification) => { if (!item.isRead) { try { await api.notifications.markRead(item.id); setItems(current => current.map(row => row.id === item.id ? {...row,isRead:true} : row)); } catch {} } if (item.link?.startsWith('/employer/')) navigate(item.link); };
  const markAll = async () => { try { await api.notifications.markAllRead(); setItems(current => current.map(item => ({...item,isRead:true}))); } catch (e: any) { setError(e.message || 'Bildirimler güncellenemedi.'); } };
  return <div className="space-y-6"><header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-5"><div><p className="text-xs font-bold uppercase tracking-wider text-brand-600">Güncellemeler</p><h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">Bildirim Merkezi</h1><p className="mt-1 text-sm text-slate-500">Başvuru ve mülakat gelişmelerini takip edin.</p></div><button onClick={() => void markAll()} disabled={!items.some(item => !item.isRead)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"><CheckCheck className="h-4 w-4"/>Tümünü Okundu İşaretle</button></header>
    <div className="flex flex-wrap gap-2">{([['all','Tümü'],['unread','Okunmamış'],['applications','Başvurular'],['interviews','Mülakatlar']] as [Filter,string][]).map(([value,label]) => <button key={value} onClick={() => setFilter(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${filter === value ? 'bg-brand-700 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>{label}</button>)}</div>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{loading ? <p className="py-8 text-center text-sm text-slate-500">Bildirimler yükleniyor…</p> : filtered.length ? <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{filtered.map(item => <button key={item.id} onClick={() => void open(item)} className={`flex w-full items-start gap-3 border-b border-slate-100 p-4 text-left last:border-0 hover:bg-slate-50 ${item.isRead ? '' : 'bg-brand-50/50'}`}><Bell className={`mt-0.5 h-4 w-4 shrink-0 ${item.isRead ? 'text-slate-400' : 'text-brand-600'}`}/><span className="min-w-0 flex-1"><strong className="block text-sm text-slate-900">{item.title}</strong><span className="mt-1 block text-xs leading-5 text-slate-600">{item.message}</span><span className="mt-1 block text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleString('tr-TR')}</span></span></button>)}</div> : <EmptyState icon={Bell} title="Bildirim yok" description="Bu filtreye uygun bildirim bulunmuyor."/>}
  </div>;
};
