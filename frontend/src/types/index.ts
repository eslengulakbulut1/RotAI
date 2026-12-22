export type UserRole = 'seeker' | 'employer';

export interface ExperienceItem {
  id: string;
  title: string;
  company: string;
  period: string;
  location: string;
  description: string;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  period: string;
  field: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  link?: string;
  tags: string[];
}

export interface SkillGapItem {
  name: string;
  priority: 'Yüksek' | 'Orta' | 'Düşük';
  demandInJobs: number; // e.g. 14 ilan bu beceriyi istiyor
  category: string;
}

export interface ExtractedSkill {
  name: string;
  standardizedName?: string;
  category: string;
  level: string;
  evidenceText?: string;
  section?: string;
  confidence?: number;
}

export interface ExtractedEducation {
  id?: string;
  school: string;
  department: string;
  degree: string;
  period?: string;
  sourceSnippet?: string;
}

export interface ExtractedExperience {
  id?: string;
  company: string;
  position: string;
  description: string;
  period?: string;
  durationMonths?: number | null;
  isCurrent?: boolean;
  sourceSnippet?: string;
}

export interface ExtractedProject {
  id?: string;
  title: string;
  description?: string;
  technologies: string[];
  link?: string;
  sourceSnippet?: string;
}

export interface ExtractedCertificate {
  id?: string;
  name: string;
  issuer?: string;
  period?: string;
  sourceSnippet?: string;
}

export interface CvExtraSection {
  title: string;
  items: string[];
}

export interface CvAnalysisResult {
  isAnalyzed?: boolean;
  score: number; // 0 - 100
  completionRate: number; // e.g. 88%
  detectedSkillsCount: number;
  detectedSkills: string[];
  detailedSkills?: ExtractedSkill[];
  educations?: ExtractedEducation[];
  experiences?: ExtractedExperience[];
  projects?: ExtractedProject[];
  certificates?: ExtractedCertificate[];
  extraSections?: CvExtraSection[];
  personalInfo?: { firstName?: string | null; lastName?: string | null; email?: string | null; phone?: string | null; location?: string | null; linkedIn?: string | null; github?: string | null; website?: string | null };
  languages?: Array<{ name: string; proficiency?: string; sourceSnippet?: string }>;
  missingSkills: SkillGapItem[];
  aiSuggestions: string[];
  lastAnalyzedAt: string;
  fileName: string;
  summary?: string;
  scoreRationale?: string;
  strengths: string[];
  weaknesses?: string[];
  scoreBreakdown?: {
    sectionCompleteness: number; detailClarity: number; evidenceSupport: number;
    achievementClarity: number; organization: number;
  };
  provider?: string;
}

export interface JobMatchDetail {
  jobId: string;
  matchScore: number; // 0 - 100
  matchingSkills: string[];
  missingSkills: string[];
  aiAssessment: string;
}

export interface ScreeningSettings {
  jobId: string;
  minimumMatchScore: number;
  technicalInterviewQuota: number;
  updatedAt?: string;
}

export type ScreeningRecommendation = 'INTERVIEW_RECOMMENDED' | 'WAITLIST' | 'REJECTION_RECOMMENDED' | 'REVIEW_REQUIRED';

export interface ScreeningSkill {
  name: string;
  cvEvidence?: string;
  evidenceSources?: Array<{ source: string; title?: string; evidence: string }>;
  importance?: string;
  requirementType?: 'REQUIRED' | 'PREFERRED';
  reason?: string;
}

export interface ScreeningCandidate {
  applicationId: string;
  autoApplied?: boolean;
  userId: string;
  email: string;
  profile?: { firstName?: string; lastName?: string; title?: string; location?: string; bio?: string; phone?: string } | null;
  applicationStatus: string;
  appliedAt: string;
  cvStatus: string;
  cvFileName: string | null;
  matchScore: number | null;
  matchedSkills: ScreeningSkill[];
  missingSkills: ScreeningSkill[];
  categoryScores: { technicalSkills?: number | null; experience?: number | null; education?: number | null; projectsAndCertificates?: number | null } | null;
  recommendation: ScreeningRecommendation;
  reason: string;
  rankAmongQualified: number | null;
  decisionId?: string;
}

export interface ScreeningPreview {
  previewId: string;
  jobId: string;
  createdAt: string;
  settings: ScreeningSettings;
  algorithmVersion: number;
  inputFingerprint: string;
  candidates: ScreeningCandidate[];
  groups: {
    interviewRecommended: ScreeningCandidate[];
    waitlist: ScreeningCandidate[];
    rejectionRecommended: ScreeningCandidate[];
    reviewRequired: ScreeningCandidate[];
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  gender?: 'erkek' | 'kadin' | 'belirtilmedi';
  title?: string;
  phone?: string;
  location?: string;
  bio?: string;
  experienceLevel?: string;
  skills?: string[];
  experience?: ExperienceItem[];
  education?: EducationItem[];
  projects?: ProjectItem[];
  certificates?: ExtractedCertificate[];
  languages?: Array<{ name: string; proficiency?: string; sourceSnippet?: string }>;
  cvUrl?: string;
  cvAnalysis?: CvAnalysisResult;
  // Employer fields
  companyName?: string;
  companyLogo?: string;
  companyWebsite?: string;
  companySize?: string;
  companyAbout?: string;
  companyLocation?: string;
  companySector?: string;
}

export type WorkType = 'Uzaktan' | 'Hibrit' | 'Ofisten';
export type JobType = 'Tam Zamanlı' | 'Yarı Zamanlı' | 'Kontratlı' | 'Staj';
export type ExperienceLevel = 'Junior (0-2 Yıl)' | 'Mid Level (2-5 Yıl)' | 'Senior (5+ Yıl)' | 'Lead / Executive';

export interface Job {
  id: string;
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  workType: WorkType;
  jobType: JobType;
  experienceLevel: ExperienceLevel;
  salaryRange: string;
  postedAt: string;
  department: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  skills: string[];
  employerId: string;
  status: 'active' | 'closed';
  applicantsCount: number;
  matchScore?: number; // Set only from a persisted job-match analysis
  source?: 'local' | 'discovered';
  isExternal?: boolean;
  platform?: string;
  externalUrl?: string;
  autoApplied?: boolean;
}

export type ApplicationStatus = 'Başvuruldu' | 'İnceleniyor' | 'Mülakat' | 'Kabul Edildi' | 'Olumsuz';

export interface Application {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  companyLogo: string;
  applicantId: string;
  applicantName: string;
  applicantTitle: string;
  applicantEmail: string;
  applicantPhone: string;
  applicantAvatar: string;
  appliedAt: string;
  status: ApplicationStatus;
  autoApplied?: boolean;
  coverNote?: string;
  matchScore?: number;
  matchingSkills?: string[];
  missingSkills?: string[];
  interviewStatus?: InterviewSessionStatus;
  interviewScore?: number | null;
  source?: 'local' | 'discovered';
  isExternal?: boolean;
  portal?: string;
  externalUrl?: string;
  location?: string;
}

export type InterviewSessionStatus = 'INVITED' | 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | 'CANCELLED';
export interface InterviewQuestion {
  id: string; position: number; category: 'CV_EVIDENCE' | 'SKILL_GAP' | 'ROLE_SCENARIO' | 'CV_PROJECT_DEEP_DIVE' | 'CORE_SOFTWARE_ENGINEERING'; competency: string;
  rubric?: { id?: string; difficulty?: 'Hard' | 'Medium-Hard' | 'Kolay' | 'Orta' | 'Zor'; expectedFocus?: string; expected_key_points?: string[] } | null;
  prompt: string; timeLimitSeconds: number; startedAt?: string | null; response?: { answer: string; submittedAt: string; durationSeconds: number | null; employerScore?: number | null } | null;
}
export interface InterviewSession {
  id: string; applicationId?: string | null; discoveredJobId?: string | null; status: InterviewSessionStatus; invitedAt: string; deadlineAt: string;
  serverNow?: string;
  startedAt?: string | null; submittedAt?: string | null; timeLimitSeconds: number; questions: InterviewQuestion[];
    job?: { id: string; title: string; company: { name: string } };
  employerScore?: number | null; employerNotes?: string | null;
}

export type AgentJobStatus = 'DISCOVERED' | 'READY_TO_APPLY' | 'APPLIED' | 'SKIPPED' | 'FAILED';
export interface AgentPreference {
  id: string; targetRoles: string[]; preferredLocations: string[]; targetPortals: string[];
  minMatchScore: number; autoApplyEnabled: boolean; isActive: boolean; lastScannedAt?: string | null; hasPortalCredentials?: boolean;
}
export interface DiscoveredJob {
  id: string; externalId?: string | null; portal: string; title: string; company: string; location?: string | null;
  jobUrl: string; description: string; matchScore: number; matchReason?: string | null; matchedSkills?: string[]; missingSkills: string[];
  generatedCoverLetter?: string | null; status: AgentJobStatus; autoApplied?: boolean; appliedAt?: string | null; createdAt: string; updatedAt: string;
}

export type NotificationType = 'INTERVIEW_INVITED' | 'INTERVIEW_SUBMITTED' | 'INTERVIEW_EVALUATED' | 'APPLICATION_STATUS';
export interface UserNotification {
  id: string; type: NotificationType; title: string; message: string; link: string; isRead: boolean; createdAt: string;
}

export interface FilterState {
  search: string;
  location: string;
  workType: string;
  jobType: string;
  experienceLevel: string;
  department: string;
  minMatchScore?: number;
}
