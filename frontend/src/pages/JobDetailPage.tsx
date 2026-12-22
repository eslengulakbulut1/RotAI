import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { ApplicationModal } from '../components/jobs/ApplicationModal';
import { CompanyAvatar } from '../components/common/CompanyAvatar';
import { api } from '../services/api';
import { mapBackendJob } from '../services/mappers';
import type { Job } from '../types';
import {
  MapPin,
  Clock,
  DollarSign,
  Building2,
  Bookmark,
  BookmarkCheck,
  ArrowLeft,
  CheckCircle2,
  Share2,
  Globe,
  Users,
  Sparkles
} from 'lucide-react';

export const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toggleSaveJob, isJobSaved, showToast } = useData();
  const { user, isAuthenticated, role } = useAuth();
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    if (!id) return;
    api.jobs.getById(id).then((item: any) => { if (active) setJob(mapBackendJob(item)); })
      .catch((err: any) => { if (active) setError(err.message || 'İlan yüklenemedi.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-slate-500">İlan yükleniyor…</div>;

  if (!job) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold text-slate-900">İş İlanı Bulunamadı</h2>
        <p className="text-slate-500">{error || 'Aradığınız iş ilanı yayından kaldırılmış veya mevcut değil.'}</p>
        <Link to="/jobs">
          <Button variant="primary">Tüm İlanlara Dön</Button>
        </Link>
      </div>
    );
  }

  const saved = isJobSaved(job.id);
  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    showToast('İlan bağlantısı kopyalandı!', 'info');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Back button */}
      <Link
        to="/jobs"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Tüm İlanlara Dön
      </Link>

      {/* 1. TOP AI MATCH BANNER FOR CANDIDATE */}
      {role !== 'employer' && (
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl p-6 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6 border border-slate-700">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-brand-300 text-xs font-semibold border border-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> CV ve ilan uyum analizi
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              CV'niz ve bu ilan için ayrı bir AI değerlendirmesi alın
            </h2>
            <p className="text-xs text-slate-300">
              Yalnızca tamamlanmış temel CV analizi üzerinden, ilanda belirtilen gereksinimler ayrıca değerlendirilir.
            </p>
          </div>

          {isAuthenticated ? <Link to="/seeker/match-analysis"><Button variant="primary" size="md" className="shrink-0">Gerçek uyum analizi yap</Button></Link> : <Button variant="primary" size="md" className="shrink-0" onClick={() => navigate('/login', { state: { from: `/jobs/${job.id}` } })}>CV Uyum Skorunu Gör</Button>}
        </div>
      )}

      {/* Header Banner Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-5">
            <CompanyAvatar name={job.company} logo={job.companyLogo} className="w-16 h-16 rounded-2xl shadow-sm" />
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-brand-600 flex items-center gap-1">
                  <Building2 className="w-4 h-4" /> {job.company}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-xs text-slate-400">{job.postedAt}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{job.title}</h1>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge variant={job.workType === 'Uzaktan' ? 'success' : 'brand'}>
                  {job.workType}
                </Badge>
                <Badge variant="slate">{job.jobType}</Badge>
                <Badge variant="purple">{job.experienceLevel}</Badge>
                <Badge variant="info">{job.department}</Badge>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => isAuthenticated ? void toggleSaveJob(job.id) : navigate('/login', { state: { from: `/jobs/${job.id}` } })}
              className={`p-3 rounded-xl border transition-colors ${
                saved
                  ? 'bg-brand-50 border-brand-200 text-brand-600'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {saved ? <BookmarkCheck className="w-5 h-5 fill-brand-600" /> : <Bookmark className="w-5 h-5" />}
            </button>
            <button
              onClick={handleShare}
              className="p-3 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors"
              title="Paylaş"
            >
              <Share2 className="w-5 h-5" />
            </button>
            <Button
              variant="primary"
              size="lg"
              onClick={() => isAuthenticated ? setIsApplyModalOpen(true) : navigate('/login', { state: { from: `/jobs/${job.id}` } })}
            >
              İlana Başvur
            </Button>
          </div>
        </div>
      </div>

      {/* REAL MATCH ANALYSIS ENTRY POINT */}
      {role !== 'employer' && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-6">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-600" /> CV - İlan Eşleşme Analizi
          </h3>
          <p className="text-sm text-slate-600">Bu sayfa başvuru öncesi otomatik veya varsayılan uyum puanı üretmez. AI değerlendirmesi CV analiziniz ve seçtiğiniz ilan üzerinden ayrıca başlatılır.</p>
          <Link to="/seeker/match-analysis"><Button variant="outline">Uyum analizleri sayfasına git</Button></Link>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left 2 cols */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-4">
            <h3 className="text-xl font-bold text-slate-900">Pozisyon Hakkında</h3>
            <p className="text-slate-600 text-sm leading-relaxed">{job.description}</p>
          </div>

          {!!job.responsibilities.length && <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-4">
            <h3 className="text-xl font-bold text-slate-900">Sorumluluklar</h3>
            <ul className="space-y-3">
              {job.responsibilities.map((resp, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                  <span>{resp}</span>
                </li>
              ))}
            </ul>
          </div>}

          {!!job.requirements.length && <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-4">
            <h3 className="text-xl font-bold text-slate-900">Aranan Nitelikler</h3>
            <ul className="space-y-3">
              {job.requirements.map((req, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>}
        </div>

        {/* Right 1 col: Company Info */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
            <h4 className="font-bold text-slate-900 text-base pb-3 border-b border-slate-100">
              Şirket Hakkında
            </h4>
            <div className="flex items-center gap-3">
              <CompanyAvatar name={job.company} logo={job.companyLogo} className="w-12 h-12 rounded-xl" />
              <div>
                <h5 className="font-bold text-slate-900 text-sm">{job.company}</h5>
                <p className="text-xs text-slate-500">Teknoloji & Kurumsal</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Ölçeklenebilir dağıtık sistemler geliştiren lider teknoloji ekosistemi.
            </p>
            <div className="pt-2 text-xs text-slate-500 space-y-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-slate-400" />
                <a href="#" className="text-brand-600 hover:underline">www.trendyol.com/careers</a>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-400" />
                <span>1000+ Çalışan</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Apply Modal */}
      <ApplicationModal
        job={job}
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
      />
    </div>
  );
};
