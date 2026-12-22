import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Job } from '../../types';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { CompanyAvatar } from '../common/CompanyAvatar';
import { MapPin, DollarSign, Bookmark, BookmarkCheck, ArrowRight, Building2, Target, ExternalLink } from 'lucide-react';

interface JobCardProps {
  job: Job;
  onApplyClick?: (job: Job) => void;
  showMatchScore?: boolean;
}

export const JobCard: React.FC<JobCardProps> = ({ job, onApplyClick, showMatchScore = true }) => {
  const { toggleSaveJob, isJobSaved } = useData();
  const { role, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const saved = isJobSaved(job.id);
  const handleSaveClick = () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    void toggleSaveJob(job.id);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200 flex flex-col justify-between group relative overflow-hidden">
      {/* Top Match Score Badge for Job Seekers */}
      {showMatchScore && role !== 'employer' && (
        job.isExternal ? (
          job.matchScore != null && (
            <span className="absolute top-0 right-0 bg-emerald-50 border-l border-b border-emerald-100 text-emerald-700 text-[10px] font-bold px-2.5 py-1 rounded-bl-xl flex items-center gap-1">
              <Target className="w-3 h-3" /> %{job.matchScore} Uyum
            </span>
          )
        ) : (
          <Link to="/seeker/match-analysis" className="absolute top-0 right-0 bg-brand-50 border-l border-b border-brand-100 text-brand-700 text-[10px] font-bold px-2.5 py-1 rounded-bl-xl flex items-center gap-1 hover:bg-brand-100">
            <Target className="w-3 h-3" /> Uyum analizi
          </Link>
        )
      )}

      <div>
        {/* Header: Company Logo & Title */}
        <div className="flex items-start justify-between gap-4 mb-4 pr-28">
          <div className="flex items-center gap-3.5">
            <CompanyAvatar name={job.company} logo={job.companyLogo} className="w-12 h-12 rounded-xl shadow-sm" />
            <div>
              <h4 className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                {job.company}
              </h4>
              {job.isExternal && job.externalUrl ? (
                <a href={job.externalUrl} target="_blank" rel="noreferrer">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                    {job.title}
                  </h3>
                </a>
              ) : (
                <Link to={`/jobs/${job.id}`}>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                    {job.title}
                  </h3>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Badges: Work type & Experience */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {job.isExternal && <Badge variant="info">{job.platform || 'Dış Portal'}</Badge>}
          {job.isExternal && job.autoApplied && <Badge variant="brand">Otomatik Başvuru</Badge>}
          <Badge variant={job.workType === 'Uzaktan' ? 'success' : job.workType === 'Hibrit' ? 'brand' : 'slate'}>
            {job.workType}
          </Badge>
          <Badge variant="slate">{job.jobType}</Badge>
          {!job.isExternal && <Badge variant="purple">{job.experienceLevel}</Badge>}
        </div>

        {/* Metadata: Location & Salary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 mb-5 bg-slate-50 p-3 rounded-xl">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{job.location}</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-slate-900">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{job.salaryRange}</span>
          </div>
        </div>

        {/* Skills Tag Pills */}
        <div className="flex flex-wrap gap-1.5 mb-6">
          {job.skills.slice(0, 4).map((skill, idx) => (
            <span
              key={idx}
              className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium"
            >
              {skill}
            </span>
          ))}
          {job.skills.length > 4 && (
            <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-xs">
              +{job.skills.length - 4}
            </span>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 pt-4 border-t border-slate-100 mt-auto">
        <button
          onClick={handleSaveClick}
          className={`p-2 rounded-xl transition-colors shrink-0 ${
            saved
              ? 'bg-brand-50 text-brand-600'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
          }`}
          title={saved ? 'Favorilerden çıkar' : 'Favorilere ekle'}
        >
          {saved ? <BookmarkCheck className="w-5 h-5 fill-brand-600" /> : <Bookmark className="w-5 h-5" />}
        </button>

        {job.isExternal ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link to={job.autoApplied ? '/seeker/agent?tab=auto_applied' : '/seeker/agent'}>
              <Button variant="ghost" size="sm">
                Kariyer Ajanında Gör
              </Button>
            </Link>
            {job.externalUrl && (
              <a href={job.externalUrl} target="_blank" rel="noreferrer">
                <Button variant="primary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                  İlan kaynağına git
                </Button>
              </a>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link to={`/jobs/${job.id}`}>
              <Button variant="ghost" size="sm">
                Detaylar & Uyum
              </Button>
            </Link>
            <Button
              variant="primary"
              size="sm"
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              onClick={() => onApplyClick && onApplyClick(job)}
            >
              Hızlı Başvur
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
