import { z } from 'zod';

const evidenceIds = z.array(z.string().min(1)).min(1);
const generatedCVChangeSchema = z.object({
  section: z.string().trim().min(1).max(120),
  changeType: z.enum(['added_summary', 'rewritten', 'reordered', 'removed', 'domain_mismatch', 'template_fallback', 'validation_note']),
  reason: z.string().trim().min(1).max(500),
  evidence: z.array(z.string().min(1)).max(20)
}).strict().superRefine((change, context) => {
  if (change.changeType !== 'validation_note' && change.evidence.length === 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['evidence'], message: 'Evidence is required for this change.' });
  }
});

/** Shared output contract for both general and job-tailored CV content. */
export const generatedCVContentSchema = z.object({
  personalInfo: z.object({
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    email: z.string().email().nullable(),
    phone: z.string().nullable(),
    location: z.string().nullable(),
    linkedIn: z.string().nullable(),
    website: z.string().nullable()
  }).strict(),
  personalInfoEvidence: z.record(z.array(z.string().min(1))),
  professionalSummary: z.string(),
  professionalSummaryEvidenceIds: z.array(z.string().min(1)),
  skills: z.array(z.object({
    name: z.string().min(1),
    category: z.string().nullable(),
    level: z.enum(['Beginner', 'Intermediate', 'Expert']).nullable(),
    sourceEvidenceIds: evidenceIds
  }).strict()),
  experiences: z.array(z.object({
    position: z.string().min(1),
    company: z.string().min(1),
    period: z.string().nullable(),
    description: z.string(),
    achievements: z.array(z.object({ text: z.string().min(1), sourceEvidenceIds: evidenceIds }).strict()),
    sourceEvidenceIds: evidenceIds
  }).strict()),
  education: z.array(z.object({
    school: z.string().min(1),
    department: z.string().min(1),
    degree: z.string().nullable(),
    period: z.string().nullable(),
    sourceEvidenceIds: evidenceIds
  }).strict()),
  projects: z.array(z.object({
    title: z.string().min(1),
    description: z.string().nullable(),
    technologies: z.array(z.string().min(1)),
    link: z.string().url().nullable(),
    sourceEvidenceIds: evidenceIds
  }).strict()),
  certificates: z.array(z.object({
    name: z.string().min(1),
    issuer: z.string().nullable(),
    period: z.string().nullable(),
    sourceEvidenceIds: evidenceIds
  }).strict()),
  languages: z.array(z.object({
    name: z.string().min(1),
    proficiency: z.string().nullable(),
    sourceEvidenceIds: evidenceIds
  }).strict()),
  extraSections: z.array(z.object({
    title: z.string().trim().min(1),
    items: z.array(z.string().trim().min(1))
  }).strict()).optional(),
  changes: z.array(generatedCVChangeSchema).max(100).optional(),
  sectionOrder: z.array(z.enum(['summary', 'skills', 'experiences', 'education', 'projects', 'certificates', 'languages'])).optional()
}).strict().superRefine((content, context) => {
  for (const [field, value] of Object.entries(content.personalInfo)) {
    if (value !== null && !(content.personalInfoEvidence[field]?.length)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['personalInfoEvidence', field], message: 'Non-null personal information requires source evidence.' });
    }
  }
  if (content.professionalSummary.trim() && content.professionalSummaryEvidenceIds.length === 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['professionalSummaryEvidenceIds'], message: 'Non-empty professional summary requires source evidence.' });
  }
});

export type GeneratedCVContent = z.infer<typeof generatedCVContentSchema>;

/** Compares model-provided evidence IDs to IDs in the immutable source snapshot. */
export function findUnknownGeneratedCVEvidenceIds(content: GeneratedCVContent, availableEvidenceIds: Iterable<string>): string[] {
  const referenced = new Set<string>([
    ...Object.values(content.personalInfoEvidence).flat(),
    ...content.professionalSummaryEvidenceIds,
    ...content.skills.flatMap(item => item.sourceEvidenceIds),
    ...content.experiences.flatMap(item => [
      ...item.sourceEvidenceIds,
      ...item.achievements.flatMap(achievement => achievement.sourceEvidenceIds)
    ]),
    ...content.education.flatMap(item => item.sourceEvidenceIds),
    ...content.projects.flatMap(item => item.sourceEvidenceIds),
    ...content.certificates.flatMap(item => item.sourceEvidenceIds),
    ...content.languages.flatMap(item => item.sourceEvidenceIds),
    ...(content.changes || []).flatMap(item => item.evidence)
  ]);
  const available = new Set(availableEvidenceIds);
  return [...referenced].filter(id => !available.has(id)).sort();
}
