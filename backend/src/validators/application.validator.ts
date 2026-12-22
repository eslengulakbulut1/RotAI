import { z } from 'zod';

export const createApplicationSchema = z.object({
  body: z.object({
    jobId: z.string().uuid('Geçerli bir Job ID giriniz.'),
    coverNote: z.string().optional()
  })
});

export const updateApplicationStatusSchema = z.object({
  body: z.object({
    status: z.enum(['SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW', 'ACCEPTED', 'REJECTED'])
  })
});
