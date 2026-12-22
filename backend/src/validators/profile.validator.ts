import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    title: z.string().optional(),
    bio: z.string().optional(),
    location: z.string().optional(),
    phone: z.string().optional(),
    profileImage: z.string().max(80_000).optional().nullable(),
    companyName: z.string().optional(),
    companyDescription: z.string().optional(),
    companyWebsite: z.string().optional(),
    companyLocation: z.string().optional(),
    companySector: z.string().trim().max(120).optional().nullable(),
    companyLogo: z.string().url().max(2048).nullable().optional()
  })
});
