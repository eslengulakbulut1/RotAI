import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { mapBackendApplication } from '../../services/mappers';
import { StatusBadge, Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { ApplicationStatus } from '../../types';
import { FileText, Building2, Calendar, CheckCircle, ArrowRight, ExternalLink, MapPin } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { InterviewSession } from '../../types';
import { CompanyAvatar } from '../../components/common/CompanyAvatar';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { interviewStatusLabels } from '../../services/mappers';

export const SeekerApplications: React.FC = () => {
  const navigate = useNavigate();
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [myApplications, setMyApplications] = useState<import('../../types').Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);
  const [evaluatedInterviewIds, setEvaluatedInterviewIds] = useState<Set<string>>(new Set());
  const [interviewWarning, setInterviewWarning] = useState('');
  useEffect(() => {
    let active = true;
    Promise.allSettled([api.applications.getAll(), api.interviews.getMine(), api.notifications.getAll()]).then(([apps, sessions, notifications]) => { if (!active) return; if (apps.status === 'fulfilled') setMyApplications((apps.value as any[]).map(mapBackendApplication)); else setError((apps.reason as any)?.message || 'Başvurular yüklenemedi.'); if (sessions.status === 'fulfilled') setInterviews(sessions.value as InterviewSession[]); else setInterviewWarning('Mülakat durumları şu anda yüklenemedi.'); if (notifications.status === 'fulfilled') { const evaluated = new Set<string>((notifications.value.items || []).filter((item: any) => item.type === 'INTERVIEW_EVALUATED').map((item: any) => item.link?.match(/\/seeker\/interviews\/([^/?]+)/)?.[1]).filter(Boolean)); setEvaluatedInterviewIds(evaluated); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredApplications = myApplications.filter((app) => {
    if (selectedStatus === 'all') return true;
    return app.status === selectedStatus;
  });

  const statusCounts = {
    all: myApplications.length,
    Başvuruldu: myApplications.filter(a => a.status === 'Başvuruldu').length,
    İnceleniyor: myApplications.filter(a => a.status === 'İnceleniyor').length,
    Mülakat: myApplications.filter(a => a.status === 'Mülakat').length,
    'Kabul Edildi': myApplications.filter(a => a.status === 'Kabul Edildi').length,
    Olumsuz: myApplications.filter(a => a.status === 'Olumsuz').length
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Başvuru Takibi</span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">İş Başvurularım</h1>
          <p className="text-slate-500 text-sm mt-1">
            Yayınlanan ilanlara yaptığınız başvuruları ve süreç durumlarını buradan takip edin.
          </p>
        </div>
      </div>

      {/* Filter Tabs Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'Tüm Başvurular' },
          { key: 'Başvuruldu', label: 'Başvuruldu' },
          { key: 'İnceleniyor', label: 'İnceleniyor' },
          { key: 'Mülakat', label: 'Mülakat' },
          { key: 'Kabul Edildi', label: 'Kabul Edildi' },
          { key: 'Olumsuz', label: 'Olumsuz' }
        ].map((tab) => {
          const count = statusCounts[tab.key as keyof typeof statusCounts] || 0;
          const isActive = selectedStatus === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setSelectedStatus(tab.key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                isActive
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Applications Timeline List */}
      {loading ? <div className="space-y-3"><CardSkeleton /><CardSkeleton /><CardSkeleton /></div> : error ? <p role="alert" className="rounded-xl bg-rose-50 p-6 text-sm text-rose-700">{error}</p> : filteredApplications.length > 0 ? (
        <div className="space-y-4">
          {interviewWarning && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{interviewWarning}</p>}
          {filteredApplications.map((app) => (
            <div
              key={app.id}
              className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-sm hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
              <div className="flex items-start gap-4">
                <CompanyAvatar name={app.companyName} logo={app.companyLogo} className="w-12 h-12 rounded-xl" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-brand-600 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" /> {app.companyName}
                    </span>
                    {app.isExternal && (
                      <>
                        <Badge variant="info">{app.portal || 'Dış Portal'}</Badge>
                        {app.autoApplied && <Badge variant="brand">Otomatik Başvuru</Badge>}
                      </>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{app.jobTitle}</h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" /> Başvuru Tarihi: {app.appliedAt}
                    </span>
                    {app.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" /> {app.location}
                      </span>
                    )}
                    {app.matchScore != null && (
                      <span className="flex items-center gap-1 text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md">
                        %{app.matchScore} Profil Eşleşmesi
                      </span>
                    )}
                  </div>
                  {app.coverNote && (
                    <p className="text-xs text-slate-600 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100 mt-2">
                      "{app.coverNote}"
                    </p>
                  )}
                </div>
              </div>

              {/* Status and Action */}
              <div className="flex flex-wrap items-center gap-3 shrink-0 border-t md:border-t-0 border-slate-100 pt-4 md:pt-0">
                {app.isExternal ? (
                  <>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Takip kaydı oluşturuldu
                    </span>
                    {app.externalUrl && (
                      <a href={app.externalUrl} target="_blank" rel="noreferrer">
                        <Button variant="outline" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                          İlan kaynağına git
                        </Button>
                      </a>
                    )}
                    <Link to={app.autoApplied ? '/seeker/agent?tab=auto_applied' : '/seeker/agent'}>
                      <Button variant="ghost" size="sm">
                        Kariyer Ajanında Gör
                      </Button>
                    </Link>
                  </>
                ) : (
                  <>
                    <StatusBadge status={app.status} size="md" />
                    {interviews.filter(session => session.applicationId === app.id && ['INVITED', 'IN_PROGRESS'].includes(session.status)).map(session => <Link key={session.id} to={`/seeker/interviews/${session.id}`}><Button variant="primary" size="sm">{session.status === 'INVITED' ? 'Mülakata Katıl' : 'Mülakata Devam Et'}</Button></Link>)}
                    {interviews.filter(session => session.applicationId === app.id && session.status === 'SUBMITTED').map(session => <div key={session.id} className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{interviewStatusLabels.SUBMITTED}</span>{evaluatedInterviewIds.has(session.id) && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">İşveren değerlendirdi</span>}</div>)}
                    {interviews.filter(session => session.applicationId === app.id && session.status === 'EXPIRED').map(session => <span key={session.id} className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">{interviewStatusLabels.EXPIRED}</span>)}
                    <Link to={`/jobs/${app.jobId}`}>
                      <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                        İlanı Görüntüle
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title="Filtreye Uygun Başvuru Bulunamadı"
          description="Seçtiğiniz başvuru durumuna ait herhangi bir kayıt mevcut değil."
          actionText="Tüm İlanları İncele"
          onAction={() => navigate('/jobs')}
        />
      )}
    </div>
  );
};
