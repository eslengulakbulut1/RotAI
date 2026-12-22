import { z } from 'zod';

export const createJobSchema = z.object({
  body: z.object({
    title: z.string().min(3, 'Pozisyon başlığı en az 3 karakter olmalıdır.'),
    description: z.string().min(10, 'Açıklama en az 10 karakter olmalıdır.'),
    location: z.string().min(2, 'Konum zorunludur.'),
    workType: z.enum(['REMOTE', 'HYBRID', 'ONSITE']).default('HYBRID'),
    employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP']).default('FULL_TIME'),
    salaryMin: z.number().optional(),
    salaryMax: z.number().optional(),
    experienceLevel: z.string().default('Mid Level'),
    skillIds: z.array(z.string()).optional()
  })
});

export const updateJobSchema = z.object({
  body: createJobSchema.shape.body.partial().extend({ status: z.enum(['ACTIVE', 'CLOSED']).optional() })
});
