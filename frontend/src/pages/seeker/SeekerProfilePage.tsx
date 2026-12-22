import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { Input, Textarea } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { useData } from '../../context/DataContext';
import { api } from '../../services/api';
import { cvAnalysisStatusLabels, enumLabel, skillCategoryLabels, skillLevelLabels } from '../../services/mappers';
import { ExperienceItem, EducationItem, ProjectItem } from '../../types';
import {
  User as UserIcon,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  GraduationCap,
  FolderGit2,
  FileDown,
  Upload,
  Edit3,
  Plus,
  Trash2,
  X,
  FileText,
  ExternalLink,
  Camera,
  Award,
  Languages
} from 'lucide-react';

export const SeekerProfilePage: React.FC = () => {
  const { user, updateUserProfile } = useAuth();
  const { showToast, uploadRealCv, cvAnalysis, isLoadingCv } = useData();

  // Modals visibility
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isExpModalOpen, setIsExpModalOpen] = useState(false);
  const [isEduModalOpen, setIsEduModalOpen] = useState(false);
  const [isProjModalOpen, setIsProjModalOpen] = useState(false);
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [cvRecords, setCvRecords] = useState<any[]>([]);
  const [skillLinks, setSkillLinks] = useState<any[]>([]);
  const [showAllCvHistory, setShowAllCvHistory] = useState(false);
  const [cvToDelete, setCvToDelete] = useState<any | null>(null);
  const [deletingCvId, setDeletingCvId] = useState<string | null>(null);
  const [isGeneratingCvSummary, setIsGeneratingCvSummary] = useState(false);
  const [generatedCvSummary, setGeneratedCvSummary] = useState('');

  // Profile General Edit Form State
  const [name, setName] = useState(user?.name || '');
  const [title, setTitle] = useState(user?.title || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [location, setLocation] = useState(user?.location || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [cvFile, setCvFile] = useState<string | null>(user?.cvUrl || user?.cvAnalysis?.fileName || null);

  const loadProfileData = React.useCallback(async (showSpinner = true) => {
    if (!user?.id || user.role !== 'seeker') return;
    if (showSpinner) setIsProfileLoading(true);
    try {
      const [profile, educations, experiences, projects, skills, cvs] = await Promise.all([
        api.profile.get(),
        api.profile.getEducations(),
        api.profile.getExperiences(),
        api.profile.getProjects(),
        api.profile.getSkills(),
        api.cv.getAll()
      ]);
      const dbProfile = profile;
      updateUserProfile({
        name: `${dbProfile.firstName || ''} ${dbProfile.lastName || ''}`.trim(),
        title: dbProfile.title || '', phone: dbProfile.phone || '', location: dbProfile.location || '',
        bio: dbProfile.bio || '', avatar: dbProfile.profileImage || undefined,
        education: educations.map((item: any) => ({ id: item.id, school: item.school, department: item.department, degree: item.degree, field: item.department, period: item.period || '' })),
        experience: experiences.map((item: any) => ({ id: item.id, title: item.position, company: item.company, period: item.period || '', location: '', description: item.description || '' })),
        projects: projects.map((item: any) => ({ id: item.id, name: item.title, description: item.description || '', link: item.link || undefined, tags: Array.isArray(item.technologies) ? item.technologies : [] })),
        skills: skills.map((item: any) => item.skill?.name).filter(Boolean),
        cvUrl: cvs.find((item: any) => item.analysisStatus === 'COMPLETED')?.fileName || ''
      });
      setSkillLinks(skills);
      setCvRecords(cvs);
      setCvFile(cvs.find((item: any) => item.analysisStatus === 'COMPLETED')?.fileName || null);
      setName(`${dbProfile.firstName || ''} ${dbProfile.lastName || ''}`.trim());
      setTitle(dbProfile.title || ''); setPhone(dbProfile.phone || '');
      setLocation(dbProfile.location || ''); setBio(dbProfile.bio || '');
    } catch (error: any) {
      showToast(error.message || 'Profil verileri yüklenemedi.', 'error');
    } finally {
      if (showSpinner) setIsProfileLoading(false);
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    void loadProfileData(true);
  }, [loadProfileData]);

  // Skill Inline Input State
  const [newSkillInput, setNewSkillInput] = useState('');

  // Experience Modal Form State
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [expTitle, setExpTitle] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expPeriod, setExpPeriod] = useState('');
  const [expLocation, setExpLocation] = useState('');
  const [expDescription, setExpDescription] = useState('');

  // Education Modal Form State
  const [editingEduId, setEditingEduId] = useState<string | null>(null);
  const [eduSchool, setEduSchool] = useState('');
  const [eduDegree, setEduDegree] = useState('Lisans');
  const [eduField, setEduField] = useState('');
  const [eduPeriod, setEduPeriod] = useState('');

  // Project Modal Form State
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [projName, setProjName] = useState('');
  const [projDescription, setProjDescription] = useState('');
  const [projTagsStr, setProjTagsStr] = useState('');
  const [projLink, setProjLink] = useState('');

  // General Profile Save
  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const [firstName, ...lastNameParts] = name.trim().split(/\s+/);
    try {
      const saved = await api.profile.update({ firstName: firstName || '', lastName: lastNameParts.join(' '), title, phone, location, bio });
      updateUserProfile({ name: `${saved.firstName} ${saved.lastName}`.trim(), title: saved.title || '', phone: saved.phone || '', location: saved.location || '', bio: saved.bio || '' });
      setIsEditModalOpen(false);
      showToast('Profil bilgileriniz kaydedildi.', 'success');
    } catch (error: any) { showToast(error.message || 'Profil kaydedilemedi.', 'error'); }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!file.type.startsWith('image/')) { showToast('Geçerli bir görsel seçin.', 'error'); return; }
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        if (result.length > 75_000) { showToast('Profil görseli çok büyük. Daha küçük bir görsel seçin.', 'error'); return; }
        api.profile.update({ profileImage: result }).then((saved: any) => {
          updateUserProfile({ avatar: saved.profileImage || undefined });
          showToast('Profil fotoğrafınız kaydedildi.', 'success');
        }).catch((error: any) => showToast(error.message || 'Profil fotoğrafı kaydedilemedi.', 'error'));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      await api.profile.update({ profileImage: null });
      updateUserProfile({ avatar: undefined });
      showToast('Profil fotoğrafınız kaldırıldı.', 'info');
    } catch (error: any) { showToast(error.message || 'Profil fotoğrafı kaldırılamadı.', 'error'); }
  };

  // Real CV Upload Action
  const handleCvUploadSimulate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (await uploadRealCv(file)) {
        setCvFile(file.name);
        await loadProfileData(false);
      }
      e.target.value = '';
    }
  };

  const handleDeleteFailedCv = async () => {
    if (!cvToDelete) return;
    setDeletingCvId(cvToDelete.id);
    try {
      await api.cv.deleteFailed(cvToDelete.id);
      setCvRecords(current => current.filter(cv => cv.id !== cvToDelete.id));
      showToast('Başarısız CV kaydı temizlendi.', 'success');
      setCvToDelete(null);
    } catch (error: any) {
      showToast(error.message || 'CV kaydı temizlenemedi.', 'error');
    } finally { setDeletingCvId(null); }
  };

  const handleTransferCvSummary = async () => {
    const summary = generatedCvSummary || cvAnalysis.summary?.trim();
    if (!summary) return;
    try {
      const saved = await api.profile.update({ bio: summary });
      setBio(saved.bio || summary);
      updateUserProfile({ bio: saved.bio || summary });
      showToast('CV özeti profilinize aktarıldı.', 'success');
    } catch (error: any) { showToast(error.message || 'CV özeti profile aktarılamadı.', 'error'); }
  };

  const handleGenerateCvSummary = async () => {
    setIsGeneratingCvSummary(true);
    try {
      const result = await api.profile.generateCvSummary() as { summary: string };
      setGeneratedCvSummary(result.summary);
      setBio(result.summary);
      updateUserProfile({ bio: result.summary });
      showToast('CV özeti Gemini ile oluşturuldu ve profile kaydedildi.', 'success');
    } catch (error: any) { showToast(error.message || 'CV özeti oluşturulamadı.', 'error'); }
    finally { setIsGeneratingCvSummary(false); }
  };

  // Skill Add & Delete Handlers
  const handleAddSkill = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newSkillInput.trim();
    if (!trimmed) return;
    const currentSkills = user?.skills || [];
    const normalizeSkill = (value: string) => value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
    if (currentSkills.some(skill => normalizeSkill(skill) === normalizeSkill(trimmed))) {
      showToast('Bu yetenek zaten profilinizde mevcut.', 'info');
      return;
    }
    try {
      const item = await api.profile.addSkill(trimmed);
      const updatedSkills = [...currentSkills, item.skill.name];
      setSkillLinks(prev => [...prev, item]);
      updateUserProfile({ skills: updatedSkills });
      setNewSkillInput('');
      showToast(`"${trimmed}" yeteneklerinize eklendi.`, 'success');
    } catch (error: any) { showToast(error.message || 'Yetenek eklenemedi.', 'error'); }
  };

  const handleRemoveSkill = async (skillToRemove: string) => {
    const currentSkills = user?.skills || [];
    const link = skillLinks.find(item => item.skill?.name === skillToRemove);
    if (!link) return;
    try {
      await api.profile.deleteSkill(link.id);
      setSkillLinks(prev => prev.filter(item => item.id !== link.id));
      updateUserProfile({ skills: currentSkills.filter(s => s !== skillToRemove) });
      showToast(`"${skillToRemove}" kaldırıldı.`, 'info');
    } catch (error: any) { showToast(error.message || 'Yetenek kaldırılamadı.', 'error'); }
  };

  // Experience Handlers
  const openExpModal = (exp?: ExperienceItem) => {
    if (exp) {
      setEditingExpId(exp.id);
      setExpTitle(exp.title);
      setExpCompany(exp.company);
      setExpPeriod(exp.period);
      setExpLocation(exp.location);
      setExpDescription(exp.description);
    } else {
      setEditingExpId(null);
      setExpTitle('');
      setExpCompany('');
      setExpPeriod('');
      setExpLocation('');
      setExpDescription('');
    }
    setIsExpModalOpen(true);
  };

  const handleSaveExp = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentExp = user?.experience || [];
    const payload = { company: expCompany, position: expTitle, period: expPeriod, isCurrent: /halen|devam/i.test(expPeriod), description: expDescription };
    try {
      const saved = editingExpId ? await api.profile.updateExperience(editingExpId, payload) : await api.profile.createExperience(payload);
      const item: ExperienceItem = { id: saved.id, title: saved.position, company: saved.company, period: saved.period || '', location: '', description: saved.description || '' };
      updateUserProfile({ experience: editingExpId ? currentExp.map(row => row.id === item.id ? item : row) : [...currentExp, item] });
      setIsExpModalOpen(false);
      showToast(editingExpId ? 'İş deneyimi güncellendi.' : 'İş deneyimi eklendi.', 'success');
    } catch (error: any) { showToast(error.message || 'İş deneyimi kaydedilemedi.', 'error'); }
  };

  const handleDeleteExp = async (expId: string) => {
    const currentExp = user?.experience || [];
    try {
      await api.profile.deleteExperience(expId);
      updateUserProfile({ experience: currentExp.filter(item => item.id !== expId) });
      showToast('Deneyim kaldırıldı.', 'info');
    } catch (error: any) { showToast(error.message || 'Deneyim kaldırılamadı.', 'error'); }
  };

  // Education Handlers
  const openEduModal = (edu?: EducationItem) => {
    if (edu) {
      setEditingEduId(edu.id);
      setEduSchool(edu.school);
      setEduDegree(edu.degree);
      setEduField(edu.field);
      setEduPeriod(edu.period);
    } else {
      setEditingEduId(null);
      setEduSchool('');
      setEduDegree('Lisans');
      setEduField('');
      setEduPeriod('');
    }
    setIsEduModalOpen(true);
  };

  const handleSaveEdu = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentEdu = user?.education || [];
    const payload = { school: eduSchool, department: eduField, degree: eduDegree, period: eduPeriod };
    try {
      const saved = editingEduId ? await api.profile.updateEducation(editingEduId, payload) : await api.profile.createEducation(payload);
      const item: EducationItem = { id: saved.id, school: saved.school, degree: saved.degree, field: saved.department, period: saved.period || '' };
      updateUserProfile({ education: editingEduId ? currentEdu.map(row => row.id === item.id ? item : row) : [...currentEdu, item] });
      setIsEduModalOpen(false);
      showToast(editingEduId ? 'Eğitim bilgisi güncellendi.' : 'Eğitim bilgisi eklendi.', 'success');
    } catch (error: any) { showToast(error.message || 'Eğitim bilgisi kaydedilemedi.', 'error'); }
  };

  const handleDeleteEdu = async (eduId: string) => {
    const currentEdu = user?.education || [];
    try {
      await api.profile.deleteEducation(eduId);
      updateUserProfile({ education: currentEdu.filter(item => item.id !== eduId) });
      showToast('Eğitim bilgisi kaldırıldı.', 'info');
    } catch (error: any) { showToast(error.message || 'Eğitim bilgisi kaldırılamadı.', 'error'); }
  };

  // Project Handlers
  const openProjModal = (proj?: ProjectItem) => {
    if (proj) {
      setEditingProjId(proj.id);
      setProjName(proj.name);
      setProjDescription(proj.description);
      setProjTagsStr((proj.tags || []).join(', '));
      setProjLink(proj.link || '');
    } else {
      setEditingProjId(null);
      setProjName('');
      setProjDescription('');
      setProjTagsStr('');
      setProjLink('');
    }
    setIsProjModalOpen(true);
  };

  const handleSaveProj = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentProj = user?.projects || [];
    const tags = projTagsStr.split(',').map(t => t.trim()).filter(Boolean);
    const payload = { title: projName, description: projDescription, technologies: tags, link: projLink || null };
    try {
      const saved = editingProjId ? await api.profile.updateProject(editingProjId, payload) : await api.profile.createProject(payload);
      const item: ProjectItem = { id: saved.id, name: saved.title, description: saved.description || '', tags: Array.isArray(saved.technologies) ? saved.technologies : [], link: saved.link || undefined };
      updateUserProfile({ projects: editingProjId ? currentProj.map(row => row.id === item.id ? item : row) : [...currentProj, item] });
      setIsProjModalOpen(false);
      showToast(editingProjId ? 'Proje güncellendi.' : 'Proje eklendi.', 'success');
    } catch (error: any) { showToast(error.message || 'Proje kaydedilemedi.', 'error'); }
  };

  const handleDeleteProj = async (projId: string) => {
    const currentProj = user?.projects || [];
    try {
      await api.profile.deleteProject(projId);
      updateUserProfile({ projects: currentProj.filter(item => item.id !== projId) });
      showToast('Proje kaldırıldı.', 'info');
    } catch (error: any) { showToast(error.message || 'Proje kaldırılamadı.', 'error'); }
  };

  const activeCvSummary = generatedCvSummary || cvAnalysis.summary?.trim() || '';
  const hasUsableCvSummary = activeCvSummary && !/cv özeti sağlanmadı/i.test(activeCvSummary);
  const normalizeProfileKey = (value: string) => value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[._–—-]+/g, ' ').replace(/\b(kulup360|kulup 360)\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const skillAliases: Record<string, string> = { 'react js': 'react', 'node js': 'nodejs', 'structured query language': 'sql', 'microsoft sql server': 'mssql' };
  const uniqueSkills = [...new Map((user?.skills || []).map(skill => { const key = skillAliases[normalizeProfileKey(skill)] || normalizeProfileKey(skill); return [key, skill] as const; })).values()];
  const uniqueExperience = [...new Map((user?.experience || []).map(exp => [`${normalizeProfileKey(exp.company)}|${normalizeProfileKey(exp.period || '')}`, exp] as const)).values()];
  const uniqueEducation = [...new Map((user?.education || []).map(edu => [`${normalizeProfileKey(edu.school)}|${normalizeProfileKey(edu.field)}`, edu] as const)).values()];
  const uniqueProjects = [...new Map((user?.projects || []).map(project => [normalizeProfileKey(project.name), project] as const)).values()];
  const certificates = (cvAnalysis.certificates?.length ? cvAnalysis.certificates : user?.certificates) || [];
  const languages = (cvAnalysis.languages?.length ? cvAnalysis.languages : user?.languages) || [];
  const achievements = (cvAnalysis.extraSections || []).filter(section => /başarı|ödül|award|achievement/i.test(section.title) && section.items.length);

  if (isProfileLoading) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Profil bilgileriniz yükleniyor…</div>;

  return (
    <div className="space-y-6">
      {/* Profile Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-5 relative">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="relative group">
              {user?.avatar ? (
                <div className="relative w-20 h-20 rounded-2xl overflow-hidden border-2 border-brand-500 shadow-md">
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-full h-full object-cover"
                  />
                  <label className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white cursor-pointer transition-opacity text-[11px] font-semibold">
                    <Camera className="w-5 h-5 mb-0.5" /> Yükle
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                </div>
              ) : (
                <label className="w-20 h-20 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 hover:border-brand-500 flex flex-col items-center justify-center text-slate-400 hover:text-brand-600 cursor-pointer transition-colors group/noavatar shadow-inner">
                  <UserIcon className="w-7 h-7 mb-0.5 text-slate-400 group-hover/noavatar:text-brand-600" />
                  <span className="text-[10px] font-bold text-slate-500">Fotoğraf</span>
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                </label>
              )}
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-slate-900">{user?.name}</h1>
              <p className="text-sm font-semibold text-brand-600">{user?.title || 'Unvan Belirtilmedi'}</p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                {user?.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" /> {user.location}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" /> {user?.email}
                </span>
                {user?.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" /> {user.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            leftIcon={<Edit3 className="w-4 h-4" />}
            onClick={() => {
              setName(user?.name || '');
              setTitle(user?.title || '');
              setPhone(user?.phone || '');
              setLocation(user?.location || '');
              setBio(user?.bio || '');
              setIsEditModalOpen(true);
            }}
          >
            Profili Düzenle
          </Button>
        </div>

        {/* Bio */}
        {user?.bio?.trim() ? (
          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Hakkında</h4>
            <p className="text-slate-700 text-sm leading-relaxed">{user.bio.trim()}</p>
          </div>
        ) : hasUsableCvSummary ? (
          <div className="pt-4 border-t border-slate-100 space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Hakkında · Aktif CV özeti</h4>
            <p className="text-slate-700 text-sm leading-relaxed">{activeCvSummary}</p>
            <div className="flex flex-wrap gap-3"><button type="button" disabled={isGeneratingCvSummary} onClick={() => void handleGenerateCvSummary()} className="text-xs font-semibold text-brand-700 hover:underline disabled:opacity-60">{isGeneratingCvSummary ? 'Oluşturuluyor...' : 'Yeniden Oluştur'}</button><button type="button" onClick={() => void handleTransferCvSummary()} className="text-xs font-semibold text-brand-700 hover:underline">CV'den profile aktar</button></div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div><h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Hakkında · Aktif CV özeti</h4><p className="mt-1 text-xs text-slate-500">CV’nizdeki bilgilere göre profesyonel bir özet oluşturun.</p></div>
            <Button size="sm" variant="primary" onClick={() => void handleGenerateCvSummary()} disabled={isGeneratingCvSummary}>{isGeneratingCvSummary ? 'Oluşturuluyor...' : 'AI ile CV Özeti Oluştur'}</Button>
          </div>
        )}
      </div>

      {/* Skills Section */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-brand-600" /> Yetenekler & Uzmanlıklar
          </h3>
          <span className="text-xs font-semibold text-slate-400">
            {uniqueSkills.length} Yetenek
          </span>
        </div>

        {/* Add Skill Bar */}
        <form onSubmit={handleAddSkill} className="flex gap-2 max-w-md">
          <input
            type="text"
            placeholder="Yetenek ekle (ör. Docker, React Native...)"
            value={newSkillInput}
            onChange={(e) => setNewSkillInput(e.target.value)}
            className="flex-1 px-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
          >
            <Plus className="w-4 h-4" /> Ekle
          </button>
        </form>

        {uniqueSkills.length > 0 ? (
          <div className="flex max-h-[260px] flex-wrap gap-2 overflow-y-auto pr-2 pt-1">
            {uniqueSkills.map((skill, idx) => {
              const link = skillLinks.find((item) => item.skill?.name === skill);
              const detail = cvAnalysis.detailedSkills?.find((d) => d.name === skill || d.standardizedName === skill);
              const category = link?.skill?.category || detail?.category;
              const rawLevel = link?.level || detail?.level;
              const level = rawLevel && rawLevel !== 'Belirtilmemiş' ? rawLevel : null;
              const isManual = link?.source === 'USER_ADDED';
              return (
                <span
                  key={idx}
                  className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-brand-50 text-brand-800 font-semibold text-xs border border-brand-100 group"
                >
                  <span>{skill}</span>
                  {category && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200">
                      {enumLabel(skillCategoryLabels, category, category || 'Belirtilmedi')}
                    </span>
                  )}
                  {level && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {enumLabel(skillLevelLabels, level, level || 'Belirtilmedi')}
                    </span>
                  )}
                  {link && (
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md ${isManual ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-sky-50 text-sky-700 border border-sky-200'}`}>
                      {isManual ? 'Manuel' : 'CV\'den Çıkarıldı'}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    className="text-brand-400 hover:text-rose-600 transition-colors ml-0.5"
                    title="Yeteneği Sil"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic pt-1">
            Henüz yetenek eklenmedi. Yukarıdaki alandan manuel yetenek ekleyebilir veya CV yükleyerek otomatik taranmasını sağlayabilirsiniz.
          </p>
        )}
      </div>

      {/* CV / Resume Management */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <FileDown className="w-5 h-5 text-brand-600" /> Özgeçmiş (CV) Dosyası
        </h3>
        {cvFile ? (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs">
                PDF
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{cvFile}</p>
                <p className="text-xs text-slate-500">Sisteme yüklenmiş aktif CV</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                  <Upload className="w-4 h-4 text-brand-600" /> Yeni CV Yükle
                </span>
                <input type="file" accept="application/pdf,.pdf" onChange={handleCvUploadSimulate} className="hidden" />
              </label>
            </div>
          </div>
        ) : (
          <div className="p-6 bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-center space-y-3">
            <p className="text-xs font-semibold text-slate-600">Henüz özgeçmiş dosyanızı yüklemediniz.</p>
            <label className="inline-block cursor-pointer">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors">
                <Upload className="w-4 h-4" /> CV Dosyası Yükle
              </span>
              <input type="file" accept="application/pdf,.pdf" onChange={handleCvUploadSimulate} className="hidden" />
            </label>
          </div>
        )}
        <div className="space-y-2 border-t border-slate-100 pt-3">
          {cvRecords.length ? (
            <details className="group">
              <summary className="cursor-pointer text-xs font-semibold text-brand-700">
                Yüklenen CV geçmişi ({cvRecords.length})
              </summary>
              <div className="mt-2 max-h-[260px] space-y-2 overflow-y-auto pr-2">
                {[...new Map(cvRecords.map(cv => [String(cv.fileName || '').toLocaleLowerCase('tr-TR'), cv])).values()].map(cv => (
                  <div key={cv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="block truncate font-medium text-slate-700">{cv.fileName}</span>
                      <span className={cv.analysisStatus === 'COMPLETED' ? 'text-emerald-700' : cv.analysisStatus === 'FAILED' ? 'text-rose-700' : 'text-amber-700'}>
                        {cv.analysisStatus === 'COMPLETED' ? `Analiz tamamlandı · ${cv.overallScore}/100` : enumLabel(cvAnalysisStatusLabels, cv.analysisStatus, 'Analiz durumu bilinmiyor')}
                      </span>
                    </div>
                    {cv.analysisStatus === 'FAILED' && (
                      <button
                        type="button"
                        onClick={() => setCvToDelete(cv)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 font-semibold text-rose-700 hover:bg-rose-50"
                        aria-label={`${cv.fileName} başarısız CV kaydını temizle`}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Temizle
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </details>
          ) : (
            <p className="text-xs text-slate-500">Henüz yüklenmiş CV geçmişi bulunmuyor.</p>
          )}
        </div>
      </div>

      {/* Work Experience Timeline */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-brand-600" /> İş Deneyimleri
          </h3>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => openExpModal()}
          >
            Deneyim Ekle
          </Button>
        </div>

        {uniqueExperience.length > 0 ? (
          <div className="max-h-[360px] space-y-4 overflow-y-auto pr-2 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
            {uniqueExperience.map((exp) => (
              <div key={exp.id} className="relative pl-8 space-y-1 group">
                <div className="absolute left-1.5 top-1.5 w-4 h-4 rounded-full bg-brand-600 border-4 border-white shadow-sm" />
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-slate-900 text-sm">{exp.title}</h4>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">{exp.period}</span>
                    <button
                      type="button"
                      onClick={() => openExpModal(exp)}
                      className="text-slate-400 hover:text-brand-600 transition-colors p-1"
                      title="Düzenle"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExp(exp.id)}
                      className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                      title="Sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-semibold text-brand-600">{exp.company}{exp.period ? ` • ${exp.period}` : ''}</p>
                <p className="text-xs text-slate-600 pt-1 leading-relaxed">{exp.description}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
            Henüz iş deneyimi eklenmedi. "Deneyim Ekle" butonuna tıklayarak geçmiş tecrübelerinizi girebilirsiniz.
          </p>
        )}
      </div>

      {/* İki Bağımsız Dikey Sütun: Eğitim + Sertifikalar + Başarılar | Projeler + Yabancı Diller */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* SOL SÜTUN */}
        <div className="space-y-5">
          {/* 1. Eğitim Bilgileri */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-brand-600" /> Eğitim Bilgileri
              </h3>
              <button
                type="button"
                onClick={() => openEduModal()}
                className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Eğitim Ekle
              </button>
            </div>

            {uniqueEducation.length > 0 ? (
              <div className="space-y-3">
                {uniqueEducation.map((edu) => (
                  <div key={edu.id} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1 relative group">
                    <div className="flex items-center justify-between">
                      <h5 className="font-bold text-slate-900 text-sm">{edu.school}</h5>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEduModal(edu)}
                          className="text-slate-400 hover:text-brand-600 transition-colors p-1"
                          title="Düzenle"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEdu(edu.id)}
                          className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">{edu.field} • {edu.degree}</p>
                    <p className="text-xs text-slate-400">{edu.period}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                Henüz eğitim bilgisi eklenmedi.
              </p>
            )}
          </div>

          {/* 2. Sertifikalar (Sabit yükseklikte iç kaydırmalı) */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-brand-600" /> Sertifikalar
              </h3>
              <span className="text-xs font-semibold text-slate-400">{certificates.length} Sertifika</span>
            </div>
            {certificates.length > 0 ? (
              <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-2">
                {certificates.map((cert, idx) => (
                  <div key={cert.id || idx} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                    <h5 className="font-bold text-slate-900 text-sm">{cert.name}</h5>
                    {(cert.issuer || cert.period) && (
                      <p className="text-xs text-slate-600">
                        {cert.issuer || 'Kurum belirtilmedi'}{cert.period ? ` • ${cert.period}` : ''}
                      </p>
                    )}
                    {cert.sourceSnippet && (
                      <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-200/60 mt-1">
                        Kaynak: "{cert.sourceSnippet}"
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                CV'den çıkarılmış sertifika bilgisi bulunmuyor.
              </p>
            )}
          </div>

          {/* 3. Başarılar (CV'de varsa görünür) */}
          {achievements.length > 0 && (
            <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Award className="h-5 w-5 text-amber-500" /> Başarılar
              </h3>
              <div className="max-h-[260px] space-y-2 overflow-y-auto pr-2">
                {achievements
                  .flatMap(section => section.items)
                  .filter((item, index, all) => all.findIndex(candidate => candidate.toLocaleLowerCase('tr-TR') === item.toLocaleLowerCase('tr-TR')) === index)
                  .map((item, index) => (
                    <p key={`${index}-${item}`} className="rounded-xl bg-amber-50/70 p-3 text-xs font-medium text-slate-700 border border-amber-100">
                      {item}
                    </p>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* SAĞ SÜTUN */}
        <div className="space-y-5">
          {/* 1. Öne Çıkan Projeler (Sabit yükseklikte iç kaydırmalı) */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FolderGit2 className="w-5 h-5 text-brand-600" /> Öne Çıkan Projeler
              </h3>
              <button
                type="button"
                onClick={() => openProjModal()}
                className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Proje Ekle
              </button>
            </div>

            {uniqueProjects.length > 0 ? (
              <div className="max-h-[320px] space-y-3 overflow-y-auto pr-2">
                {uniqueProjects.map((proj) => (
                  <div key={proj.id} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-2 relative group">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                        {proj.name}
                        {proj.link && (
                          <a href={proj.link} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">
                            <ExternalLink className="w-3.5 h-3.5 inline" />
                          </a>
                        )}
                      </h5>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openProjModal(proj)}
                          className="text-slate-400 hover:text-brand-600 transition-colors p-1"
                          title="Düzenle"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProj(proj.id)}
                          className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{proj.description}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(proj.tags || []).map((t, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[10px] rounded font-medium">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                Henüz öne çıkan proje eklenmedi.
              </p>
            )}
          </div>

          {/* 2. Yabancı Diller (Kompakt & İlerleme Çubuklu) */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Languages className="w-5 h-5 text-brand-600" /> Yabancı Diller
              </h3>
              <span className="text-xs font-semibold text-slate-400">{languages.length} Dil</span>
            </div>
            {languages.length > 0 ? (
              <div className="space-y-3">
                {languages.map((lang, idx) => {
                  const proficiency = lang.proficiency || '';
                  const levelMatch = proficiency.match(/\b(A1|A2|B1|B2|C1|C2|ana dil|ileri|orta|başlangıç)\b/i);
                  const level = levelMatch?.[1]?.toLocaleLowerCase('tr-TR');
                  const proficiencyPercent = level ? ({ a1: 17, a2: 33, b1: 50, b2: 67, c1: 83, c2: 100, 'ana dil': 100, ileri: 83, orta: 50, başlangıç: 25 } as Record<string, number>)[level] || 50 : 0;
                  return (
                    <div key={`${lang.name}-${idx}`} className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="font-bold text-slate-900 text-sm">{lang.name}</h5>
                        {lang.proficiency && (
                          <span className="text-[11px] font-semibold text-brand-700 px-2.5 py-0.5 rounded-full bg-brand-50">
                            {lang.proficiency}
                          </span>
                        )}
                      </div>
                      {proficiency && (
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-brand-500" style={{ width: `${proficiencyPercent}%` }} />
                        </div>
                      )}
                      {lang.sourceSnippet && (
                        <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-200/60 mt-1">
                          Kaynak: "{lang.sourceSnippet}"
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                CV'den çıkarılmış yabancı dil bilgisi bulunmuyor.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Edit General Profile Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Profil Bilgilerini Düzenle"
        subtitle="İşverenlerin profilinizi incelemesini kolaylaştırın"
      >
        <form onSubmit={handleProfileSave} className="space-y-4">
          <Input
            label="Ad Soyad"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Meslek / Profesyonel Unvan"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Telefon"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Konum"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                Profil Fotoğrafı
              </label>
              <div className="flex items-center gap-2 pt-1">
                <label className="cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                    <Camera className="w-3.5 h-3.5 text-brand-600" /> Fotoğraf Yükle
                  </span>
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                </label>
                {user?.avatar && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="text-xs text-rose-600 font-semibold hover:underline"
                  >
                    Kaldır
                  </button>
                )}
              </div>
            </div>
          </div>

          <Textarea
            label="Hakkımda / Özet"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsEditModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary">
              Değişiklikleri Kaydet
            </Button>
          </div>
        </form>
      </Modal>

      {/* Experience Modal */}
      <Modal
        isOpen={isExpModalOpen}
        onClose={() => setIsExpModalOpen(false)}
        title={editingExpId ? "İş Deneyimini Düzenle" : "Yeni İş Deneyimi Ekle"}
        subtitle="Geçmiş pozisyonlarınızı ve başarılarınızı detaylandırın"
      >
        <form onSubmit={handleSaveExp} className="space-y-4">
          <Input
            label="Pozisyon Unvanı"
            placeholder="ör. Senior Frontend Developer"
            value={expTitle}
            onChange={(e) => setExpTitle(e.target.value)}
            required
          />
          <Input
            label="Şirket Adı"
            placeholder="ör. Trendyol Teknoloji"
            value={expCompany}
            onChange={(e) => setExpCompany(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Çalışma Dönemi"
              placeholder="ör. 2022 - Halen"
              value={expPeriod}
              onChange={(e) => setExpPeriod(e.target.value)}
              required
            />
          </div>
          <Textarea
            label="Açıklama & Sorumluluklar"
            placeholder="Geliştirdiğiniz projeler ve üstlendiğiniz sorumluluklar..."
            rows={3}
            value={expDescription}
            onChange={(e) => setExpDescription(e.target.value)}
            required
          />
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsExpModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary">
              {editingExpId ? "Güncelle" : "Ekle"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Education Modal */}
      <Modal
        isOpen={isEduModalOpen}
        onClose={() => setIsEduModalOpen(false)}
        title={editingEduId ? "Eğitim Bilgisini Düzenle" : "Yeni Eğitim Ekle"}
        subtitle="Okul ve mezuniyet bilgilerinizi girin"
      >
        <form onSubmit={handleSaveEdu} className="space-y-4">
          <Input
            label="Okul / Üniversite"
            placeholder="ör. İstanbul Teknik Üniversitesi"
            value={eduSchool}
            onChange={(e) => setEduSchool(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Bölüm"
              placeholder="ör. Bilgisayar Mühendisliği"
              value={eduField}
              onChange={(e) => setEduField(e.target.value)}
              required
            />
            <Input
              label="Derece"
              placeholder="ör. Lisans / Yüksek Lisans"
              value={eduDegree}
              onChange={(e) => setEduDegree(e.target.value)}
              required
            />
          </div>
          <Input
            label="Tarih / Dönem"
            placeholder="ör. 2018 - 2022"
            value={eduPeriod}
            onChange={(e) => setEduPeriod(e.target.value)}
            required
          />
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsEduModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary">
              {editingEduId ? "Güncelle" : "Ekle"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Project Modal */}
      <Modal
        isOpen={isProjModalOpen}
        onClose={() => setIsProjModalOpen(false)}
        title={editingProjId ? "Projeyi Düzenle" : "Yeni Proje Ekle"}
        subtitle="Öne çıkan kişisel veya açık kaynak projelerinizi tanıtın"
      >
        <form onSubmit={handleSaveProj} className="space-y-4">
          <Input
            label="Proje Adı"
            placeholder="ör. E-Ticaret Design System Kit"
            value={projName}
            onChange={(e) => setProjName(e.target.value)}
            required
          />
          <Textarea
            label="Proje Açıklaması"
            placeholder="Projenin amacı ve kullandığınız teknolojiler..."
            rows={3}
            value={projDescription}
            onChange={(e) => setProjDescription(e.target.value)}
            required
          />
          <Input
            label="Etiketler / Kullanılan Teknolojiler (Virgülle ayırın)"
            placeholder="ör. React, TypeScript, Tailwind CSS"
            value={projTagsStr}
            onChange={(e) => setProjTagsStr(e.target.value)}
          />
          <Input
            label="Proje Bağlantısı / GitHub Linki (Opsiyonel)"
            placeholder="https://github.com/..."
            value={projLink}
            onChange={(e) => setProjLink(e.target.value)}
          />
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsProjModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary">
              {editingProjId ? "Güncelle" : "Ekle"}
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmModal
        isOpen={Boolean(cvToDelete)}
        title="Başarısız CV kaydını temizle"
        description="Bu başarısız analiz kaydını ve yüklenen dosyasını silmek istiyor musunuz?"
        confirmText="Evet, Temizle"
        isLoading={Boolean(cvToDelete && deletingCvId === cvToDelete.id)}
        onCancel={() => {
          if (!deletingCvId) setCvToDelete(null);
        }}
        onConfirm={handleDeleteFailedCv}
      />
    </div>
  );
};
