import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Job } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { CompanyAvatar } from '../common/CompanyAvatar';
import { Textarea } from '../common/Input';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { Briefcase, Building2, CheckCircle, FileText, User as UserIcon, AlertTriangle, UploadCloud } from 'lucide-react';

interface ApplicationModalProps {
  job: Job | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ApplicationModal: React.FC<ApplicationModalProps> = ({ job, isOpen, onClose }) => {
  const { user } = useAuth();
  const { applyToJob } = useData();
  const navigate = useNavigate();
  const [coverNote, setCoverNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  if (!job) return null;

  const hasCv = !!(user?.cvUrl || user?.cvAnalysis?.fileName);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasCv) return;

    setIsSubmitting(true);
    const success = await applyToJob(job.id, coverNote);
    setIsSubmitting(false);
    if (success) {
      setIsSuccess(true);
      window.setTimeout(() => {
        setIsSuccess(false);
        setCoverNote('');
        onClose();
      }, 1500);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="İş İlanına Başvur"
      subtitle={`${job.company} - ${job.title}`}
    >
      {isSuccess ? (
        <div className="text-center py-8 space-y-4">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto animate-bounce">
            <CheckCircle className="w-10 h-10" />
          </div>
          <h4 className="text-xl font-bold text-slate-900">Başvurunuz Alındı!</h4>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            Başvurunuz <span className="font-semibold text-slate-900">{job.company}</span> insan kaynakları ekibine başarıyla iletildi.
          </p>
        </div>
      ) : !hasCv ? (
        <div className="text-center py-6 space-y-4">
          <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h4 className="text-lg font-bold text-slate-900">Henüz CV Yüklemediniz</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              İlanlara başvurabilmek ve yapay zeka uyum skorunuzu görebilmek için önce özgeçmişinizi yüklemelisiniz.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Button variant="outline" size="sm" onClick={onClose}>
              Vazgeç
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UploadCloud className="w-4 h-4" />}
              onClick={() => {
                onClose();
                navigate('/seeker/cv-analysis');
              }}
            >
              CV Yükle & Analiz Başlat
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Summary Box */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
            <div className="flex items-center gap-3">
              <CompanyAvatar name={job.company} logo={job.companyLogo} className="w-10 h-10 rounded-lg" />
              <div>
                <h5 className="font-bold text-slate-900 text-sm">{job.title}</h5>
                <p className="text-xs text-slate-500">{job.company} • {job.location}</p>
              </div>
            </div>

            {/* Applicant Quick Info */}
            <div className="pt-3 border-t border-slate-200/60 grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-slate-600">
                <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-medium">{user?.name}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span className="truncate">{user?.cvUrl || user?.cvAnalysis?.fileName || 'Profil CV\'si'}</span>
              </div>
            </div>
          </div>

          {/* Cover letter field */}
          <Textarea
            label="Ön Yazı / Notunuz (Opsiyonel)"
            placeholder="Neden bu pozisyona uygun olduğunuzu ve bu şirkette çalışma motivasyonunuzu kısaca açıklayın..."
            value={coverNote}
            onChange={(e) => setCoverNote(e.target.value)}
            rows={4}
          />

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Başvuruyu Tamamla
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
