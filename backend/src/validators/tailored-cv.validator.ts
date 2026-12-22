import { z } from 'zod';
import { generatedCVContentSchema } from './generated-cv.validator';

const id = z.string().trim().min(1).max(128);

export const generateGeneralCVSchema = z.object({
  body: z.object({ sourceCVId: id.optional() }).strict()
});

export const generateJobTailoredCVSchema = z.object({
  params: z.object({ jobId: id }),
  body: z.object({ sourceCVId: id.optional() }).strict()
});

export const createTemplateCVSchema = z.object({
  body: z.object({ sourceCVId: id.optional(), jobId: id.optional() }).strict()
});

export const tailoredCVIdSchema = z.object({ params: z.object({ id }) });

export const updateTailoredCVSchema = z.object({
  params: z.object({ id }),
  body: z.object({
    title: z.string().trim().min(1).max(160).optional(),
    content: generatedCVContentSchema.optional()
  }).strict().refine(value => value.title !== undefined || value.content !== undefined, 'En az bir düzenlenecek alan gönderilmelidir.')
});
