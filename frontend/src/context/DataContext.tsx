import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { FilterState, CvAnalysisResult } from '../types';
import { useAuth } from './AuthContext';
import { api } from '../services/api';

export interface ToastNotification {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

interface DataContextType {
  savedJobIds: string[];
  toasts: ToastNotification[];
  filters: FilterState;
  cvAnalysis: CvAnalysisResult;
  isLoadingCv: boolean;
  cvError: string | null;
  cvStage: 'idle' | 'uploading' | 'extracting' | 'analyzing' | 'saving' | 'completed' | 'failed';
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  applyToJob: (jobId: string, coverNote?: string) => Promise<boolean>;
  toggleSaveJob: (jobId: string) => Promise<void>;
  isJobSaved: (jobId: string) => boolean;
  uploadRealCv: (file: File) => Promise<boolean>;
  reanalyzeCv: (cvId?: string) => Promise<boolean>;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  removeToast: (id: string) => void;
}

const defaultFilters: FilterState = {
  search: '',
  location: '',
  workType: '',
  jobType: '',
  experienceLevel: '',
  department: '',
  minMatchScore: 0
};

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUserProfile } = useAuth();

  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);

  const externalFavoritesKey = (userId: string) => `kariyerium_external_favorites_${userId}`;
  const readExternalFavorites = (userId: string): string[] => {
    try {
      const raw = localStorage.getItem(externalFavoritesKey(userId));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string' && item.startsWith('discovered-')) : [];
    } catch {
      return [];
    }
  };
  const writeExternalFavorites = (userId: string, ids: string[]) => {
    try {
      localStorage.setItem(externalFavoritesKey(userId), JSON.stringify(ids));
    } catch { /* ignore storage quota errors */ }
  };

  useEffect(() => {
    let active = true;
    if (!user || user.role !== 'seeker') { setSavedJobIds([]); return; }
    const externalIds = readExternalFavorites(user.id);
    api.favorites.getAll()
      .then((favorites: any[]) => { if (active) setSavedJobIds([...new Set([...favorites.map(item => item.jobId), ...externalIds])]); })
      .catch(() => { if (active) setSavedJobIds(externalIds); });
    return () => { active = false; };
  }, [user?.id, user?.role]);

  const [isLoadingCv, setIsLoadingCv] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvStage, setCvStage] = useState<DataContextType['cvStage']>('idle');
  const pollCvStage = (cv: any) => {
    if (cv?.analysisStatus === 'EXTRACTING') setCvStage('extracting');
    else if (cv?.analysisStatus === 'PROCESSING' || cv?.analysisStatus === 'PENDING') setCvStage('analyzing');
    else if (cv?.analysisStatus === 'SAVING') setCvStage('saving');
    else if (cv?.analysisStatus === 'COMPLETED') setCvStage('completed');
    else if (cv?.analysisStatus === 'FAILED') setCvStage('failed');
  };

  // Helper to map backend CV to frontend format
  const mapBackendCvToAnalysis = useCallback((cv: any): CvAnalysisResult => {
    const extractedCvSkills = (cv.cvSkills || []).filter((cs: any) => cs.source !== 'USER_ADDED');
    const detectedSkills = extractedCvSkills.map((cs: any) => cs.skill?.name || cs.skillId);
    const detailedSkills = extractedCvSkills.map((cs: any) => ({
      name: cs.skill?.name || cs.skillId,
      standardizedName: cs.skill?.standardizedName || cs.skill?.name,
      category: cs.skill?.category || 'General',
      level: cs.level || 'Intermediate',
      evidenceText: cs.evidenceText || undefined,
      section: cs.section || undefined,
      confidence: cs.confidence || 1.0
    }));

    const educations = (cv.educations || []).map((e: any) => ({
      id: e.id,
      school: e.school,
      department: e.department,
      degree: e.degree,
      period: e.period || '',
      sourceSnippet: e.sourceSnippet
    }));

    const experiences = (cv.experiences || []).map((e: any) => ({
      id: e.id,
      company: e.company,
      position: e.position,
      description: e.description,
      period: e.period || '',
      isCurrent: e.isCurrent,
      sourceSnippet: e.sourceSnippet
    }));

    const projects = (cv.projects || []).map((p: any) => ({
      id: p.id,
      title: p.title,
      name: p.title,
      description: p.description || '',
      technologies: Array.isArray(p.technologies) ? p.technologies : [],
      tags: Array.isArray(p.technologies) ? p.technologies : [],
      link: p.link,
      sourceSnippet: p.sourceSnippet
    }));

    const certificates = (cv.certificates || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      issuer: c.issuer,
      period: c.period,
      sourceSnippet: c.sourceSnippet
    }));

    const analysis = cv.aiAnalyses && cv.aiAnalyses.length > 0 ? cv.aiAnalyses[0] : null;
    const score = cv.overallScore ?? analysis?.score ?? 0;
    const summary = analysis?.summary || '';
    const aiSuggestions = (analysis?.recommendations && analysis.recommendations.length > 0)
      ? analysis.recommendations
      : [];
    const rawResponse = analysis?.rawResponse || {};
    const languages = Array.isArray(rawResponse.languages)
      ? rawResponse.languages
        .filter((language: any) => typeof language?.name === 'string' && language.name.trim())
        .map((language: any) => ({
          name: language.name,
          proficiency: typeof language.proficiency === 'string' ? language.proficiency : undefined,
          sourceSnippet: typeof language.sourceSnippet === 'string' ? language.sourceSnippet : undefined
        }))
      : [];
    const extraSections = Array.isArray(rawResponse.extraSections)
      ? rawResponse.extraSections
        .filter((section: any) => typeof section?.title === 'string' && section.title.trim())
        .map((section: any) => ({
          title: section.title.trim(),
          items: Array.isArray(section.items)
            ? section.items.filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
            : []
        }))
        .filter((section: { title: string; items: string[] }) => section.items.length > 0)
      : [];
    const strengths = Array.isArray(rawResponse.strengths)
      ? rawResponse.strengths.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      : Array.isArray(analysis?.strengths)
        ? analysis.strengths.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
        : [];
    const rawEducations = (rawResponse.educations || []).map((e: any) => ({ id: e.id, school: e.school, department: e.department, degree: e.degree || '', period: e.period || '', sourceSnippet: e.sourceSnippet }));
    const rawExperiences = (rawResponse.experiences || []).map((e: any) => ({ id: e.id, company: e.company, position: e.position, description: e.description || '', period: e.period || '', durationMonths: e.durationMonths ?? null, isCurrent: e.isCurrent, sourceSnippet: e.sourceSnippet }));
    const rawProjects = (rawResponse.projects || []).map((p: any) => ({ id: p.id, title: p.title, name: p.title, description: p.description || '', technologies: Array.isArray(p.technologies) ? p.technologies : [], tags: Array.isArray(p.technologies) ? p.technologies : [], link: p.link, sourceSnippet: p.sourceSnippet }));
    const rawCertificates = (rawResponse.certificates || []).map((c: any) => ({ id: c.id, name: c.name, issuer: c.issuer, period: c.period, sourceSnippet: c.sourceSnippet }));

    const mergedEducations = educations.length ? educations : rawEducations;
    const mergedExperiences = experiences.length
      ? experiences.map((exp: any) => {
          const rawMatch = rawExperiences.find((r: any) =>
            r.company?.toLowerCase() === exp.company?.toLowerCase()
            && r.position?.toLowerCase() === exp.position?.toLowerCase()
            && (r.period || '') === (exp.period || '')
          );
          return { ...exp, durationMonths: exp.durationMonths ?? rawMatch?.durationMonths ?? null };
        })
      : rawExperiences;
    const mergedProjects = projects.length ? projects : rawProjects;
    const mergedCertificates = certificates.length ? certificates : rawCertificates;

    return {
      isAnalyzed: analysis?.status === 'COMPLETED',
      score,
      completionRate: rawResponse.scoreBreakdown?.sectionCompleteness ?? 0,
      detectedSkillsCount: detectedSkills.length,
      detectedSkills,
      detailedSkills,
      educations: mergedEducations,
      experiences: mergedExperiences,
      projects: mergedProjects,
      certificates: mergedCertificates,
      extraSections,
      personalInfo: rawResponse.personalInfo || {},
      languages,
      missingSkills: [],
      aiSuggestions,
      lastAnalyzedAt: new Date(analysis?.createdAt || cv.uploadedAt || Date.now()).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }),
      fileName: cv.fileName,
      summary,
      scoreRationale: rawResponse.scoreRationale,
      scoreBreakdown: rawResponse.scoreBreakdown,
      strengths,
      weaknesses: Array.isArray(analysis?.weaknesses) ? analysis.weaknesses : [],
      provider: analysis?.provider || 'Qwen2.5-VL-7B (Custom QLoRA)'
    };
  }, []);

  const buildProfileFieldsFromAnalysis = (fileName: string, analysis: CvAnalysisResult) => ({
    cvAnalysis: analysis,
    cvUrl: fileName,
    skills: analysis.detectedSkills,
    education: (analysis.educations || []).map(ed => ({
      id: ed.id || '',
      school: ed.school,
      degree: ed.degree,
      period: ed.period || '',
      field: ed.department
    })),
    experience: (analysis.experiences || []).map(ex => ({
      id: ex.id || '',
      title: ex.position,
      company: ex.company,
      period: ex.period || '',
      location: '',
      description: ex.description
    })),
    projects: (analysis.projects || []).map(pr => ({
      id: pr.id || '',
      name: pr.title,
      description: pr.description || '',
      link: pr.link,
      tags: pr.technologies
    })),
    certificates: analysis.certificates || [],
    languages: analysis.languages || []
  });

  // Fetch latest real CV on mount / user change
  useEffect(() => {
    let isMounted = true;
    const fetchLatestCv = async () => {
      if (!user) return;
      try {
        const latestCv = await api.cv.getLatest();
      if (latestCv && latestCv.id && isMounted) {
          pollCvStage(latestCv);
          let analysisCv = latestCv;
          if (!latestCv.aiAnalyses?.some((item: any) => item.status === 'COMPLETED')) {
            const history: any[] = await api.cv.getAll();
            analysisCv = history.find((item: any) => item.aiAnalyses?.some((record: any) => record.status === 'COMPLETED')) || latestCv;
          }
          if (!analysisCv.aiAnalyses?.some((item: any) => item.status === 'COMPLETED')) {
            setCvError(latestCv.errorMessage || (latestCv.analysisStatus === 'PROCESSING' ? 'CV analizi devam ediyor.' : 'Son CV analizi tamamlanamadı.'));
            return;
          }
          setCvError(latestCv.errorMessage || null);
          const analysis = mapBackendCvToAnalysis(analysisCv);
          updateUserProfile(buildProfileFieldsFromAnalysis(analysisCv.fileName, analysis));
        } else if (isMounted) {
          setCvStage('idle');
        }
      } catch (err: any) {
        if (isMounted) setCvError(err.message || 'CV bilgileri yüklenemedi.');
      }
    };

    fetchLatestCv();
    return () => { isMounted = false; };
  }, [user?.id]);

  const uploadRealCv = async (file: File): Promise<boolean> => {
    setIsLoadingCv(true);
    setCvStage('uploading');
    setCvError(null);
    const poll = setInterval(() => { api.cv.getLatest().then(pollCvStage).catch(() => undefined); }, 1000);
    try {
      const savedCv = await api.cv.upload(file);
      const analysis = mapBackendCvToAnalysis(savedCv);
      if (!analysis.isAnalyzed) throw new Error('Analiz henüz tamamlanmadı; tamamlanmış rapor gösterilmiyor.');
      setCvStage('completed');

      updateUserProfile(buildProfileFieldsFromAnalysis(savedCv.fileName, analysis));

      showToast(`CV analizi başarıyla tamamlandı: ${file.name} · ${analysis.detectedSkillsCount} yetenek çıkarıldı · Skor ${analysis.score}/100.`, 'success');
      return true;
    } catch (err: any) {
      const msg = err.message || 'CV analizi gerçekleştirilemedi.';
      setCvStage('failed');
      setCvError(msg);
      showToast(msg, 'error');
      return false;
    } finally {
      clearInterval(poll);
      setIsLoadingCv(false);
    }
  };

  const reanalyzeCv = async (cvId?: string): Promise<boolean> => {
    setIsLoadingCv(true);
    setCvStage('analyzing');
    setCvError(null);
    const poll = setInterval(() => { api.cv.getLatest().then(pollCvStage).catch(() => undefined); }, 1000);
    try {
      const latest = await api.cv.getLatest();
      if (!latest) throw new Error('Yeniden analiz edilecek CV bulunamadı.');

      const reanalyzed = await api.cv.reanalyze(cvId || latest.id);
      const analysis = mapBackendCvToAnalysis(reanalyzed);
      if (!analysis.isAnalyzed) throw new Error('Analiz henüz tamamlanmadı; tamamlanmış rapor gösterilmiyor.');
      setCvStage('completed');

      updateUserProfile(buildProfileFieldsFromAnalysis(reanalyzed.fileName, analysis));

      showToast(`CV başarıyla yeniden analiz edildi! Skor: ${analysis.score}/100`, 'success');
      return true;
    } catch (err: any) {
      const msg = err.message || 'CV yeniden analizi başarısız oldu.';
      setCvStage('failed');
      setCvError(msg);
      showToast(msg, 'error');
      return false;
    } finally {
      clearInterval(poll);
      setIsLoadingCv(false);
    }
  };

  // Derived cvAnalysis for currently active user
  const cvAnalysis: CvAnalysisResult = user?.cvAnalysis || {
    score: 0,
    completionRate: 0,
    detectedSkillsCount: 0,
    fileName: '',
    lastAnalyzedAt: 'Henüz analiz yapılmadı',
    detectedSkills: [],
    missingSkills: [],
    aiSuggestions: [],
    strengths: []
  };

  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [filters, setFilters] = useState<FilterState>(defaultFilters);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 5500);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
  };

  const applyToJob = async (jobId: string, coverNote?: string): Promise<boolean> => {
    if (!user) {
      showToast('Başvuru yapmak için lütfen giriş yapın.', 'error');
      return false;
    }
    try {
      await api.applications.create(jobId, coverNote);
      showToast('Başvurunuz başarıyla iletildi.', 'success');
      return true;
    } catch (error: any) {
      showToast(error.message || 'Başvuru gönderilemedi.', 'error');
      return false;
    }
  };

  const toggleSaveJob = async (jobId: string): Promise<void> => {
    if (!user || user.role !== 'seeker') { showToast('Favori işlemi için iş arayan hesabıyla giriş yapın.', 'error'); return; }
    try {
      if (jobId.startsWith('discovered-')) {
        const externalIds = readExternalFavorites(user.id);
        if (externalIds.includes(jobId)) {
          const nextExternal = externalIds.filter(id => id !== jobId);
          writeExternalFavorites(user.id, nextExternal);
          setSavedJobIds(prev => prev.filter(id => id !== jobId));
          showToast('İlan favorilerden çıkarıldı.', 'info');
        } else {
          const nextExternal = [...new Set([...externalIds, jobId])];
          writeExternalFavorites(user.id, nextExternal);
          setSavedJobIds(prev => prev.includes(jobId) ? prev : [...prev, jobId]);
          showToast('İlan favorilerinize eklendi.', 'success');
        }
        return;
      }
      if (savedJobIds.includes(jobId)) {
        await api.favorites.remove(jobId);
        setSavedJobIds(prev => prev.filter(id => id !== jobId));
        showToast('İlan favorilerden çıkarıldı.', 'info');
      } else {
        await api.favorites.add(jobId);
        setSavedJobIds(prev => prev.includes(jobId) ? prev : [...prev, jobId]);
        showToast('İlan favorilerinize eklendi.', 'success');
      }
    } catch (error: any) { showToast(error.message || 'Favori işlemi tamamlanamadı.', 'error'); }
  };

  const isJobSaved = (jobId: string) => savedJobIds.includes(jobId);

  return (
    <DataContext.Provider
      value={{
        savedJobIds,
        toasts,
        filters,
        cvAnalysis,
        isLoadingCv,
        cvError,
        cvStage,
        setFilters,
        resetFilters,
        applyToJob,
        toggleSaveJob,
        isJobSaved,
        uploadRealCv,
        reanalyzeCv,
        showToast,
        removeToast
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
