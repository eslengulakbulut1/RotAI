import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { mapBackendJob } from '../../services/mappers';
import { useData } from '../../context/DataContext';
import { JobCard } from '../../components/jobs/JobCard';
import { ApplicationModal } from '../../components/jobs/ApplicationModal';
import { EmptyState } from '../../components/common/EmptyState';
import { Job } from '../../types';
import { Bookmark } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const SeekerFavorites: React.FC = () => {
  const navigate = useNavigate();
  const { savedJobIds } = useData();
  const [savedJobs, setSavedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedJobForApply, setSelectedJobForApply] = useState<Job | null>(null);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const externalSavedIds = savedJobIds.filter(id => id.startsWith('discovered-'));
    Promise.all([
      api.favorites.getAll(),
      externalSavedIds.length ? api.jobs.getAll() : Promise.resolve([])
    ])
      .then(([items, allJobs]: [any[], any[]]) => {
        if (!active) return;
        const localSaved = items.map(item => mapBackendJob(item.job));
        const externalSaved = allJobs
          .filter(job => externalSavedIds.includes(job.id))
          .map(mapBackendJob);
        setSavedJobs([...localSaved, ...externalSaved]);
      })
      .catch((err: any) => { if (active) setError(err.message || 'Favoriler yüklenemedi.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [savedJobIds.join('|')]);

  const handleApplyClick = (job: Job) => {
    setSelectedJobForApply(job);
    setIsApplyModalOpen(true);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Favorilerim</span>
        <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Kaydedilen İş İlanları</h1>
        <p className="text-slate-500 text-sm mt-1">
          Daha sonra başvurmak üzere favorilerinize kaydettiğiniz pozisyonlar.
        </p>
      </div>

      {loading ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">Favoriler yükleniyor…</p> : error ? <p role="alert" className="rounded-xl bg-rose-50 p-6 text-sm text-rose-700">{error}</p> : savedJobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {savedJobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onApplyClick={handleApplyClick}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Bookmark}
          title="Henüz Favori İlanınız Yok"
          description="Beğendiğiniz iş ilanlarındaki yer imi simgesine tıklayarak favorilerinize kaydedebilirsiniz."
          actionText="İlanları Keşfet"
          onAction={() => navigate('/jobs')}
        />
      )}

      {/* Apply Modal */}
      <ApplicationModal
        job={selectedJobForApply}
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
      />
    </div>
  );
};
