import { z } from 'zod';

const stringList = z.array(z.string().trim().min(1).max(120)).max(30);
export const updateAgentPreferencesSchema = z.object({ body: z.object({
  targetRoles: stringList.optional(),
  preferredLocations: stringList.optional(),
  targetPortals: z.array(z.enum(['Savunma Kariyer', 'LinkedIn', 'Kariyer.net'])).max(3).optional(),
  minMatchScore: z.number().int().min(50).max(95).optional(),
  autoApplyEnabled: z.boolean().optional(),
  isActive: z.boolean().optional(),
  portalCredentials: z.string().max(20_000).optional(),
  clearPortalCredentials: z.boolean().optional()
}) });
export const getAgentJobsSchema = z.object({ query: z.object({ status: z.enum(['DISCOVERED', 'READY_TO_APPLY', 'APPLIED', 'SKIPPED', 'FAILED']).optional(), minScore: z.coerce.number().int().min(0).max(100).optional() }) });
export const applyDiscoveredJobSchema = z.object({ body: z.object({ generatedCoverLetter: z.string().trim().max(8000).optional() }) });
export const n8nNotifySchema = z.object({
  body: z.object({
    userId: z.string().trim().min(1).optional(),
    email: z.string().trim().email().optional(),
    jobTitle: z.string().trim().min(1).max(300),
    company: z.string().trim().min(1).max(300),
    portal: z.string().trim().max(120).optional(),
    matchScore: z.coerce.number().int().min(0).max(100),
    jobUrl: z.string().trim().max(2000).optional(),
    matchReason: z.string().trim().max(4000).optional()
  }).refine(data => Boolean(data.userId || data.email), {
    message: 'userId veya email alanlarından en az biri gereklidir.'
  })
});
