import type { Application, ApplicationStatus, Job } from '../types';

export const workTypeLabels: Record<string, Job['workType']> = { REMOTE: 'Uzaktan', HYBRID: 'Hibrit', ONSITE: 'Ofisten' };
export const employmentLabels: Record<string, Job['jobType']> = { FULL_TIME: 'Tam Zamanlı', PART_TIME: 'Yarı Zamanlı', CONTRACT: 'Kontratlı', INTERNSHIP: 'Staj' };
export const applicationStatusLabels: Record<string, ApplicationStatus> = {
  SUBMITTED: 'Başvuruldu', UNDER_REVIEW: 'İnceleniyor', INTERVIEW: 'Mülakat', ACCEPTED: 'Kabul Edildi', REJECTED: 'Olumsuz'
};
export const cvAnalysisStatusLabels: Record<string, string> = { PENDING: 'Analiz bekliyor', PROCESSING: 'Analiz sürüyor', EXTRACTING: 'CV hazırlanıyor', SAVING: 'Analiz kaydediliyor', COMPLETED: 'Analiz Tamamlandı', FAILED: 'Analiz başarısız', MISSING: 'CV yok' };
export const interviewStatusLabels: Record<string, string> = { INVITED: 'Davet edildi', IN_PROGRESS: 'Devam ediyor', SUBMITTED: 'Tamamlandı', EXPIRED: 'Süresi doldu', CANCELLED: 'İptal edildi' };
export const skillImportanceLabels: Record<string, string> = { HIGH: 'Yüksek Öncelik', MEDIUM: 'Orta Öncelik', LOW: 'Düşük Öncelik' };
export const skillLevelLabels: Record<string, string> = { BEGINNER: 'Başlangıç', INTERMEDIATE: 'Orta', ADVANCED: 'İleri', EXPERT: 'Uzman', HIGH: 'Yüksek', MEDIUM: 'Orta', LOW: 'Düşük' };
export const skillCategoryLabels: Record<string, string> = { TECHNICAL: 'Teknik', SOFT_SKILL: 'Kişisel yetkinlik', LANGUAGE: 'Dil', TOOL: 'Araç', DOMAIN: 'Alan bilgisi' };
export const generationStatusLabels: Record<string, string> = { PENDING: 'Bekliyor', PROCESSING: 'Hazırlanıyor', COMPLETED: 'Tamamlandı', FAILED: 'Başarısız' };
export const reviewStatusLabels: Record<string, string> = { DRAFT: 'Taslak', APPROVED: 'Onaylandı', ARCHIVED: 'Arşivlendi' };
export const enumLabel = (dictionary: Record<string, string>, value?: string | null, fallback = 'Belirtilmedi') => value ? dictionary[value] || fallback : fallback;

export function mapBackendJob(job: any): Job {
  return {
    id: job.id,
    title: job.title,
    company: job.company?.name || 'Şirket bilgisi yok',
    companyLogo: job.company?.logo || '',
    location: job.location,
    workType: workTypeLabels[job.workType] || 'Hibrit',
    jobType: employmentLabels[job.employmentType] || 'Tam Zamanlı',
    experienceLevel: job.experienceLevel || 'Mid Level (2-5 Yıl)',
    salaryRange: job.salaryMin != null || job.salaryMax != null
      ? `${job.salaryMin ?? '—'} - ${job.salaryMax ?? '—'} ₺`
      : 'Belirtilmedi',
    postedAt: job.createdAt ? new Date(job.createdAt).toLocaleDateString('tr-TR') : '',
    department: job.department || 'Genel',
    description: job.description || '',
    responsibilities: [],
    requirements: [],
    skills: (job.jobSkills || []).map((item: any) => item.skill?.name).filter(Boolean),
    employerId: job.company?.userId || '',
    status: job.status === 'CLOSED' ? 'closed' : 'active',
    applicantsCount: job._count?.applications ?? 0,
    matchScore: typeof job.matchScore === 'number' ? job.matchScore : undefined,
    source: job.source === 'discovered' || job.isExternal ? 'discovered' : 'local',
    isExternal: Boolean(job.isExternal || job.source === 'discovered'),
    platform: job.platform || job.portal || undefined,
    externalUrl: job.externalUrl || undefined,
    autoApplied: job.autoApplied === true
  };
}

export function mapBackendApplication(application: any): Application {
  const job = application.job || {};
  const company = job.company || {};
  const profile = application.user?.profile || {};
  return {
    id: application.id,
    jobId: application.jobId,
    jobTitle: job.title || 'İlan bilgisi yok',
    companyName: company.name || 'Şirket bilgisi yok',
    companyLogo: company.logo || '',
    applicantId: application.userId,
    applicantName: `${profile.firstName || ''} ${profile.lastName || ''}`.trim(),
    applicantTitle: profile.title || '',
    applicantEmail: application.user?.email || '',
    applicantPhone: profile.phone || '',
    applicantAvatar: profile.profileImage || '',
    appliedAt: application.appliedAt ? new Date(application.appliedAt).toLocaleDateString('tr-TR') : '',
    status: applicationStatusLabels[application.status] || 'Başvuruldu',
    autoApplied: application.autoApplied === true,
    coverNote: application.coverNote || undefined,
    matchScore: application.match?.score ?? application.matchScore ?? undefined,
    matchingSkills: application.match?.matchedSkills ?? application.matchingSkills ?? [],
    missingSkills: application.match?.missingSkills ?? application.missingSkills ?? [],
    interviewStatus: application.interviewSessions?.[0]?.status,
    interviewScore: application.interviewSessions?.[0]?.employerScore ?? null,
    source: application.source === 'discovered' || application.isExternal ? 'discovered' : 'local',
    isExternal: Boolean(application.isExternal || application.source === 'discovered'),
    portal: application.portal || undefined,
    externalUrl: application.externalUrl || undefined,
    location: application.location || job.location || undefined
  };
}
