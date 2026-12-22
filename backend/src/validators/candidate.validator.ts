import { z } from 'zod';

const period = z.string().max(100).optional().nullable();

export const educationSchema = z.object({
  body: z.object({
    school: z.string().trim().min(1).max(200),
    department: z.string().trim().min(1).max(200),
    degree: z.string().trim().min(1).max(100),
    period
  })
});

export const experienceSchema = z.object({
  body: z.object({
    company: z.string().trim().min(1).max(200),
    position: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).default(''),
    period,
    isCurrent: z.boolean().optional().default(false)
  })
});

export const projectSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().max(5000).optional().nullable(),
    technologies: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
    link: z.string().url().optional().or(z.literal('')).nullable()
  })
});

export const candidateSkillSchema = z.object({
  body: z.object({ name: z.string().trim().min(1).max(100), level: z.string().trim().max(40).optional() })
});
