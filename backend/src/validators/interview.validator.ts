import { z } from 'zod';

export const createInterviewSchema = z.object({
  body: z.object({
    questionCount: z.number().int().min(3).max(10).default(5),
    timeLimitMinutes: z.number().int().min(5).max(90).default(30)
  })
});

export const saveInterviewResponseSchema = z.object({
  body: z.object({ answer: z.string().trim().min(1).max(12000) })
});

export const evaluateInterviewSchema = z.object({
  body: z.object({
    employerScore: z.number().int().min(0).max(100).nullable(),
    employerNotes: z.string().max(10000).nullable(),
    questionScores: z.array(z.object({ questionId: z.string().uuid(), score: z.number().int().min(0).max(100) })).optional()
  })
});
