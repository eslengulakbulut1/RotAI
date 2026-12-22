import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { mapBackendJob } from '../../services/mappers';
import { Job } from '../../types';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { useData } from '../../context/DataContext';
import { PlusCircle, Users, ShieldCheck, Trash2 } from 'lucide-react';
import { ConfirmModal } from '../../components/common/ConfirmModal';

export const EmployerJobsPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useData();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingJob, setDeletingJob] = useState<Job | null>(null);
  const [deleting, setDeleting] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setJobs((await api.jobs.getMine()).map(mapBackendJob)); }
    catch (e: any) { setError(e.message || 'İlanlar yüklenemedi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const setStatus = async (job: Job) => {
    try {
      const raw = await api.jobs.update(job.id, { status: job.status === 'active' ? 'CLOSED' : 'ACTIVE' });
      setJobs(prev => prev.map(item => item.id === job.id ? mapBackendJob(raw) : item));
      showToast('İlan durumu güncellendi.', 'success');
    } catch (e: any) { showToast(e.message || 'İlan durumu güncellenemedi.', 'error'); }
  };
  const deleteJob = async () => {
    if (!deletingJob) return;
    setDeleting(true);
    try {
      await api.jobs.delete(deletingJob.id);
      setJobs(current => current.filter(item => item.id !== deletingJob.id));
      showToast('İlan silindi.', 'success');
      setDeletingJob(null);
    } catch (e: any) { showToast(e.message || 'İlan silinemedi.', 'error'); }
    finally { setDeleting(false); }
  };
  return <div className="space-y-8">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6"><div><span className="text-xs font-bold uppercase tracking-wider text-brand-600">İlan Yönetimi</span><h1 className="text-3xl font-extrabold text-slate-900 mt-1">Yayınlanan İş İlanlarım</h1><p className="text-slate-500 text-sm mt-1">Şirketinize ait ilanlar ve başvuru sayıları.</p></div><Link to="/employer/jobs/new"><Button variant="primary" leftIcon={<PlusCircle className="w-4 h-4" />}>Yeni İlan Oluştur</Button></Link></div>
    {loading ? <p className="text-sm text-slate-500">İlanlar yükleniyor…</p> : error ? <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}<button className="ml-3 underline" onClick={() => void load()}>Tekrar dene</button></div> : jobs.length === 0 ? <EmptyState icon={Users} title="Henüz ilanınız yok" description="Yeni ilan oluşturarak aday başvurusu almaya başlayın." actionText="Yeni İlan Oluştur" onAction={() => navigate('/employer/jobs/new')} /> : <div className="space-y-4">{jobs.map(job => <div key={job.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5"><div className="space-y-2"><div className="flex items-center gap-2"><h3 className="text-lg font-bold text-slate-900">{job.title}</h3><Badge variant={job.status === 'active' ? 'success' : 'slate'}>{job.status === 'active' ? 'Aktif' : 'Kapalı'}</Badge></div><div className="flex flex-wrap items-center gap-3 text-xs text-slate-500"><span>{job.workType}</span><span>•</span><span>{job.location}</span><span>•</span><strong className="text-brand-600">{job.applicantsCount} başvuru</strong></div></div><div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" onClick={() => void setStatus(job)}>{job.status === 'active' ? 'Yayından kaldır' : 'Yeniden yayınla'}</Button><Link to={`/employer/jobs/${job.id}/screening`}><Button variant="secondary" size="sm" leftIcon={<ShieldCheck className="w-4 h-4"/>}>Ön Eleme</Button></Link><Link to={`/employer/jobs/${job.id}/edit`}><Button variant="outline" size="sm">Düzenle</Button></Link><Link to={`/jobs/${job.id}`}><Button variant="ghost" size="sm">Önizle</Button></Link><Button variant="danger" size="sm" leftIcon={<Trash2 className="h-4 w-4"/>} onClick={() => setDeletingJob(job)}>Sil</Button></div></div>)}</div>}
    <ConfirmModal isOpen={Boolean(deletingJob)} title="İlanı sil" description={deletingJob ? `“${deletingJob.title}” ilanını silmek istediğinize emin misiniz? Bu işlem geri alınamaz.` : ""} confirmText="İlanı sil" onCancel={() => { if (!deleting) setDeletingJob(null); }} onConfirm={deleteJob} isLoading={deleting}/>
  </div>;
};
