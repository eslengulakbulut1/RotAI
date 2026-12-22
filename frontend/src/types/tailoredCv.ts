export type GeneratedCVStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type GeneratedCVReviewStatus = 'DRAFT' | 'APPROVED' | 'ARCHIVED';
export type GeneratedCVType = 'GENERAL_OPTIMIZED' | 'JOB_TAILORED' | 'GENERAL_TEMPLATE' | 'JOB_TEMPLATE';

export interface GeneratedCVExtraSection {
  title: string;
  items: string[];
}

export interface GeneratedCVChange {
  section: string;
  changeType: 'added_summary' | 'rewritten' | 'reordered' | 'removed' | 'domain_mismatch' | 'template_fallback' | 'validation_note';
  reason: string;
  evidence: string[];
}

export interface GeneratedCVContent {
  personalInfo: {
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    linkedIn: string | null;
    website: string | null;
  };
  personalInfoEvidence: Record<string, string[]>;
  professionalSummary: string;
  professionalSummaryEvidenceIds: string[];
  skills: Array<{ name: string; category: string | null; level: 'Beginner' | 'Intermediate' | 'Expert' | null; sourceEvidenceIds: string[] }>;
  experiences: Array<{
    position: string; company: string; period: string | null; description: string;
    achievements: Array<{ text: string; sourceEvidenceIds: string[] }>;
    sourceEvidenceIds: string[];
  }>;
  education: Array<{ school: string; department: string; degree: string | null; period: string | null; sourceEvidenceIds: string[] }>;
  projects: Array<{ title: string; description: string | null; technologies: string[]; link: string | null; sourceEvidenceIds: string[] }>;
  certificates: Array<{ name: string; issuer: string | null; period: string | null; sourceEvidenceIds: string[] }>;
  languages: Array<{ name: string; proficiency: string | null; sourceEvidenceIds: string[] }>;
  extraSections?: GeneratedCVExtraSection[];
  changes?: GeneratedCVChange[];
  sectionOrder?: Array<'summary' | 'skills' | 'experiences' | 'education' | 'projects' | 'certificates' | 'languages'>;
}

export interface GeneratedCVRecord {
  id: string;
  userId: string;
  sourceCVId: string;
  jobId: string | null;
  type: GeneratedCVType;
  status: GeneratedCVStatus;
  reviewStatus: GeneratedCVReviewStatus;
  title: string;
  version: number;
  content: GeneratedCVContent | null;
  sourceSnapshot: {
    fileName?: string;
    evidence?: Array<{ id: string; kind: string; text: string; data?: any }>;
    analysis?: { extraSections?: GeneratedCVExtraSection[] };
  };
  jobSnapshot: { title?: string; company?: string; source?: string; portal?: string; externalUrl?: string; deterministicMatch?: { score: number | null } } | null;
  pdfUrl: string | null;
  docxUrl: string | null;
  aiProvider: string | null;
  aiModel: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SourceCVOption {
  id: string;
  fileName: string;
  analysisStatus: string;
  uploadedAt: string;
  aiAnalyses?: Array<{ status: string }>;
}

export interface TailoredCVJobOption {
  id: string;
  title: string;
  company?: { name?: string };
  status: string;
  location: string;
  source?: 'local' | 'discovered';
  isExternal?: boolean;
  platform?: string;
  matchScore?: number;
  createdAt?: string;
}
