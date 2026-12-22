import React, { useEffect, useState } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { JobFilter } from '../components/jobs/JobFilter';
import { JobCard } from '../components/jobs/JobCard';
import { ApplicationModal } from '../components/jobs/ApplicationModal';
import { EmptyState } from '../components/common/EmptyState';
import { Job } from '../types';
import { api } from '../services/api';
import { mapBackendJob } from '../services/mappers';
import { Briefcase, LayoutGrid, ListFilter } from 'lucide-react';

export const JobsPage: React.FC = () => {
  const { filters, resetFilters } = useData();
  const { isAuthenticated } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedJobForApply, setSelectedJobForApply] = useState<Job | null>(null);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api.jobs.getAll().then((items: any[]) => { if (active) setJobs(items.map(mapBackendJob)); })
      .catch((err: any) => { if (active) setError(err.message || 'İlanlar yüklenemedi.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Filter jobs based on filter state
  const filteredJobs = jobs.filter((job) => {
    if (job.status !== 'active') return false;

    if (
      filters.search &&
      !job.title.toLowerCase().includes(filters.search.toLowerCase()) &&
      !job.company.toLowerCase().includes(filters.search.toLowerCase()) &&
      !job.skills.some(s => s.toLowerCase().includes(filters.search.toLowerCase()))
    ) {
      return false;
    }

    if (
      filters.location &&
      !job.location.toLowerCase().includes(filters.location.toLowerCase())
    ) {
      return false;
    }

    if (filters.workType && job.workType !== filters.workType) {
      return false;
    }

    if (filters.jobType && job.jobType !== filters.jobType) {
      return false;
    }

    if (
      filters.experienceLevel &&
      job.experienceLevel !== filters.experienceLevel
    ) {
      return false;
    }

    return true;
  });

  const handleApplyClick = (job: Job) => {
    setSelectedJobForApply(job);
    setIsApplyModalOpen(true);
  };

  return (
    <div className={isAuthenticated ? 'w-full space-y-8' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8'}>
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600">İş İlanları Katalogu</span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Açık Pozisyonları Keşfedin</h1>
          <p className="text-slate-500 text-sm mt-1">
            Teknoloji, tasarım ve yönetim alanlarında doğrulanmış en güncel iş ilanları.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 shadow-sm self-start md:self-auto">
          <Briefcase className="w-4 h-4 text-brand-600" />
          <span>{filteredJobs.length} Aktif İlan Bulundu</span>
        </div>
      </div>

      {/* Filter Component */}
      <JobFilter />

      {/* Jobs Grid or Empty State */}
      {loading ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">İlanlar yükleniyor…</p> : error ? <p role="alert" className="rounded-xl bg-rose-50 p-6 text-sm text-rose-700">{error}</p> : filteredJobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredJobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onApplyClick={handleApplyClick}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="Aramanızla Eşleşen İş İlanı Bulunamadı"
          description="Filtreleme kriterlerinizi genişletmeyi veya farklı anahtar kelimeler aramayı deneyebilirsiniz."
          actionText="Filtreleri Sıfırla"
          onAction={resetFilters}
        />
      )}

      {/* Application Modal */}
      <ApplicationModal
        job={selectedJobForApply}
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
      />
    </div>
  );
};
