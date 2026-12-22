import { z } from 'zod';

export const screeningSettingsSchema = z.object({
  body: z.object({
    minimumMatchScore: z.number().int().min(0).max(100),
    technicalInterviewQuota: z.number().int().min(0).max(500)
  })
});
