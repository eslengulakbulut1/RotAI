import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../config/prisma';
import { ProfileService } from './profile.service';

function replaceMethod(target: any, method: string, implementation: (...args: any[]) => any) {
  const original = target[method];
  target[method] = implementation;
  return () => { target[method] = original; };
}

test('getProfile returns only the profile selected by the authenticated userId', async () => {
  let query: any;
  const restore = replaceMethod(prisma.profile as any, 'findUnique', async (args: any) => { query = args; return { userId: 'candidate-1' }; });
  try {
    const result = await ProfileService.getProfile('candidate-1');
    assert.equal(query.where.userId, 'candidate-1');
    assert.equal(result.userId, 'candidate-1');
  } finally { restore(); }
});

test('updateProfile persists profile fields under the authenticated userId', async () => {
  let upsertArgs: any;
  const restoreUpsert = replaceMethod(prisma.profile as any, 'upsert', async (args: any) => { upsertArgs = args; return { userId: 'candidate-1' }; });
  const restoreFind = replaceMethod(prisma.profile as any, 'findUnique', async () => ({ userId: 'candidate-1', title: 'Engineer' }));
  try {
    const result = await ProfileService.updateProfile('candidate-1', { firstName: 'Ada', title: 'Engineer', location: 'Ankara' }, 'JOB_SEEKER');
    assert.equal(upsertArgs.where.userId, 'candidate-1');
    assert.equal(upsertArgs.update.firstName, 'Ada');
    assert.equal(result.title, 'Engineer');
  } finally { restoreUpsert(); restoreFind(); }
});

test('candidate profile updates ignore submitted company fields and do not create a company', async () => {
  let profileUpsertArgs: any;
  let companyUpsertCalled = false;
  const restoreProfileUpsert = replaceMethod(prisma.profile as any, 'upsert', async (args: any) => { profileUpsertArgs = args; return { userId: 'candidate-1' }; });
  const restoreProfileFind = replaceMethod(prisma.profile as any, 'findUnique', async () => ({ userId: 'candidate-1', title: 'Engineer' }));
  const restoreCompanyUpsert = replaceMethod(prisma.company as any, 'upsert', async () => { companyUpsertCalled = true; });
  try {
    const result = await ProfileService.updateProfile('candidate-1', {
      firstName: 'Ada', title: 'Engineer', companyName: 'Unauthorized Ltd'
    }, 'JOB_SEEKER');
    assert.equal(profileUpsertArgs.update.firstName, 'Ada');
    assert.equal(profileUpsertArgs.update.companyName, undefined);
    assert.equal(companyUpsertCalled, false);
    assert.equal(result.title, 'Engineer');
  } finally { restoreProfileUpsert(); restoreProfileFind(); restoreCompanyUpsert(); }
});

test('employer profile updates can create or update company details', async () => {
  let companyUpsertArgs: any;
  const restoreProfileUpsert = replaceMethod(prisma.profile as any, 'upsert', async () => ({ userId: 'employer-1' }));
  const restoreProfileFind = replaceMethod(prisma.profile as any, 'findUnique', async () => ({ userId: 'employer-1', user: { company: { name: 'Example Co' } } }));
  const restoreCompanyUpsert = replaceMethod(prisma.company as any, 'upsert', async (args: any) => { companyUpsertArgs = args; });
  try {
    await ProfileService.updateProfile('employer-1', { firstName: 'Ece', companyName: 'Example Co' }, 'EMPLOYER');
    assert.equal(companyUpsertArgs.where.userId, 'employer-1');
    assert.equal(companyUpsertArgs.create.name, 'Example Co');
    assert.equal(companyUpsertArgs.update.name, 'Example Co');
  } finally { restoreProfileUpsert(); restoreProfileFind(); restoreCompanyUpsert(); }
});

test('employer profile updates persist a direct company logo URL', async () => {
  let companyUpsertArgs: any;
  const restores = [
    replaceMethod(prisma.profile as any, 'upsert', async () => ({ userId: 'employer-1' })),
    replaceMethod(prisma.profile as any, 'findUnique', async () => ({ userId: 'employer-1', user: { company: { logo: 'https://cdn.example.com/logo.webp' } } })),
    replaceMethod(prisma.company as any, 'upsert', async (args: any) => { companyUpsertArgs = args; })
  ];
  try {
    await ProfileService.updateProfile('employer-1', { companyLogo: 'https://cdn.example.com/logo.webp' }, 'EMPLOYER');
    assert.equal(companyUpsertArgs.where.userId, 'employer-1');
    assert.equal(companyUpsertArgs.update.logo, 'https://cdn.example.com/logo.webp');
    assert.equal(companyUpsertArgs.create.logo, 'https://cdn.example.com/logo.webp');
  } finally { restores.reverse().forEach(restore => restore()); }
});

test('education create, update and delete use the owner-scoped existing model', async () => {
  let createArgs: any;
  let findArgs: any;
  let updateArgs: any;
  let deleteArgs: any;
  const restores = [
    replaceMethod(prisma.education as any, 'create', async (args: any) => { createArgs = args; return args.data; }),
    replaceMethod(prisma.education as any, 'findFirst', async (args: any) => { findArgs = args; return { id: 'edu-1', userId: 'candidate-1' }; }),
    replaceMethod(prisma.education as any, 'update', async (args: any) => { updateArgs = args; return { id: args.where.id, ...args.data }; }),
    replaceMethod(prisma.education as any, 'deleteMany', async (args: any) => { deleteArgs = args; return { count: 1 }; })
  ];
  try {
    await ProfileService.createEducation('candidate-1', { school: 'Uni', department: 'CS', degree: 'BSc' });
    assert.deepEqual(createArgs.data, { school: 'Uni', department: 'CS', degree: 'BSc', userId: 'candidate-1', cvId: null });
    await ProfileService.updateEducation('candidate-1', 'edu-1', { school: 'Updated Uni' });
    assert.deepEqual(findArgs.where, { id: 'edu-1', userId: 'candidate-1' });
    assert.deepEqual(updateArgs, { where: { id: 'edu-1' }, data: { school: 'Updated Uni', cvId: null } });
    await ProfileService.deleteEducation('candidate-1', 'edu-1');
    assert.deepEqual(deleteArgs.where, { id: 'edu-1', userId: 'candidate-1' });
  } finally { restores.reverse().forEach(restore => restore()); }
});

test('education belonging to another user cannot be updated or deleted', async () => {
  const restoreFind = replaceMethod(prisma.education as any, 'findFirst', async () => null);
  const restoreDelete = replaceMethod(prisma.education as any, 'deleteMany', async () => ({ count: 0 }));
  const restoreUpdate = replaceMethod(prisma.education as any, 'update', async () => { throw new Error('update must not be called'); });
  try {
    await assert.rejects(ProfileService.updateEducation('candidate-2', 'edu-owned-by-1', { school: 'Changed' }), (error: any) => error.statusCode === 404);
    await assert.rejects(ProfileService.deleteEducation('candidate-2', 'edu-owned-by-1'), (error: any) => error.statusCode === 404);
  } finally { restoreFind(); restoreDelete(); restoreUpdate(); }
});

test('experience create, update and delete use the owner-scoped existing model', async () => {
  let createArgs: any;
  let findArgs: any;
  let updateArgs: any;
  let deleteArgs: any;
  const restores = [
    replaceMethod(prisma.experience as any, 'create', async (args: any) => { createArgs = args; return args.data; }),
    replaceMethod(prisma.experience as any, 'findFirst', async (args: any) => { findArgs = args; return { id: 'exp-1', userId: 'candidate-1' }; }),
    replaceMethod(prisma.experience as any, 'update', async (args: any) => { updateArgs = args; return { id: args.where.id, ...args.data }; }),
    replaceMethod(prisma.experience as any, 'deleteMany', async (args: any) => { deleteArgs = args; return { count: 1 }; })
  ];
  try {
    await ProfileService.createExperience('candidate-1', { company: 'Acme', position: 'Dev', description: 'Built APIs' });
    assert.equal(createArgs.data.userId, 'candidate-1');
    assert.equal(createArgs.data.cvId, null);
    await ProfileService.updateExperience('candidate-1', 'exp-1', { position: 'Senior Dev' });
    assert.deepEqual(findArgs.where, { id: 'exp-1', userId: 'candidate-1' });
    assert.deepEqual(updateArgs.data, { position: 'Senior Dev', cvId: null });
    await ProfileService.deleteExperience('candidate-1', 'exp-1');
    assert.deepEqual(deleteArgs.where, { id: 'exp-1', userId: 'candidate-1' });
  } finally { restores.reverse().forEach(restore => restore()); }
});

test('experience belonging to another user cannot be updated or deleted', async () => {
  const restoreFind = replaceMethod(prisma.experience as any, 'findFirst', async () => null);
  const restoreDelete = replaceMethod(prisma.experience as any, 'deleteMany', async () => ({ count: 0 }));
  const restoreUpdate = replaceMethod(prisma.experience as any, 'update', async () => { throw new Error('update must not be called'); });
  try {
    await assert.rejects(ProfileService.updateExperience('candidate-2', 'exp-owned-by-1', { position: 'Changed' }), (error: any) => error.statusCode === 404);
    await assert.rejects(ProfileService.deleteExperience('candidate-2', 'exp-owned-by-1'), (error: any) => error.statusCode === 404);
  } finally { restoreFind(); restoreDelete(); restoreUpdate(); }
});

test('project create, update and delete use the owner-scoped existing model', async () => {
  let createArgs: any;
  let findArgs: any;
  let updateArgs: any;
  let deleteArgs: any;
  const restores = [
    replaceMethod(prisma.project as any, 'create', async (args: any) => { createArgs = args; return args.data; }),
    replaceMethod(prisma.project as any, 'findFirst', async (args: any) => { findArgs = args; return { id: 'project-1', userId: 'candidate-1' }; }),
    replaceMethod(prisma.project as any, 'update', async (args: any) => { updateArgs = args; return { id: args.where.id, ...args.data }; }),
    replaceMethod(prisma.project as any, 'deleteMany', async (args: any) => { deleteArgs = args; return { count: 1 }; })
  ];
  try {
    await ProfileService.createProject('candidate-1', { title: 'Portfolio', technologies: ['React'] });
    assert.equal(createArgs.data.userId, 'candidate-1');
    assert.equal(createArgs.data.cvId, null);
    await ProfileService.updateProject('candidate-1', 'project-1', { title: 'Updated Portfolio' });
    assert.deepEqual(findArgs.where, { id: 'project-1', userId: 'candidate-1' });
    assert.deepEqual(updateArgs.data, { title: 'Updated Portfolio', cvId: null });
    await ProfileService.deleteProject('candidate-1', 'project-1');
    assert.deepEqual(deleteArgs.where, { id: 'project-1', userId: 'candidate-1' });
  } finally { restores.reverse().forEach(restore => restore()); }
});

test('project belonging to another user cannot be updated or deleted', async () => {
  const restoreFind = replaceMethod(prisma.project as any, 'findFirst', async () => null);
  const restoreDelete = replaceMethod(prisma.project as any, 'deleteMany', async () => ({ count: 0 }));
  const restoreUpdate = replaceMethod(prisma.project as any, 'update', async () => { throw new Error('update must not be called'); });
  try {
    await assert.rejects(ProfileService.updateProject('candidate-2', 'project-owned-by-1', { title: 'Changed' }), (error: any) => error.statusCode === 404);
    await assert.rejects(ProfileService.deleteProject('candidate-2', 'project-owned-by-1'), (error: any) => error.statusCode === 404);
  } finally { restoreFind(); restoreDelete(); restoreUpdate(); }
});

test('addSkill attaches a user-added skill to that user\'s latest CV', async () => {
  let cvQuery: any;
  let skillArgs: any;
  let cvSkillArgs: any;
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async (args: any) => { cvQuery = args; return { id: 'cv-1' }; });
  const restoreSkill = replaceMethod(prisma.skill as any, 'upsert', async (args: any) => { skillArgs = args; return { id: 'skill-1', name: args.create.name }; });
  const restoreLink = replaceMethod(prisma.cVSkill as any, 'upsert', async (args: any) => { cvSkillArgs = args; return { id: 'cvskill-1', ...args.create, skill: { id: 'skill-1', name: 'Rust' } }; });
  try {
    await ProfileService.addSkill('candidate-1', ' Rust ');
    assert.equal(cvQuery.where.userId, 'candidate-1');
    assert.deepEqual(skillArgs.create, { name: 'Rust', standardizedName: 'Rust', category: 'General' });
    assert.deepEqual(cvSkillArgs.where.cvId_skillId, { cvId: 'cv-1', skillId: 'skill-1' });
    assert.equal(cvSkillArgs.create.source, 'USER_ADDED');
  } finally { restoreCv(); restoreSkill(); restoreLink(); }
});

test('addSkill requires a CV and does not create unrelated records without one', async () => {
  const restoreCv = replaceMethod(prisma.cV as any, 'findFirst', async () => null);
  const restoreSkill = replaceMethod(prisma.skill as any, 'upsert', async () => { throw new Error('skill upsert must not be called'); });
  try {
    await assert.rejects(ProfileService.addSkill('candidate-1', 'Rust'), (error: any) => error.statusCode === 409);
  } finally { restoreCv(); restoreSkill(); }
});

test('getSkills scopes CVSkills to the owner and returns one record per skill, preferring the newest CV', async () => {
  let query: any;
  const newest = new Date('2026-01-02T00:00:00Z');
  const older = new Date('2026-01-01T00:00:00Z');
  const restore = replaceMethod(prisma.cVSkill as any, 'findMany', async (args: any) => {
    query = args;
    return [
      { id: 'newer-link', skillId: 'skill-1', skill: { name: 'React' }, cv: { uploadedAt: newest } },
      { id: 'older-link', skillId: 'skill-1', skill: { name: 'React' }, cv: { uploadedAt: older } },
      { id: 'other-link', skillId: 'skill-2', skill: { name: 'SQL' }, cv: { uploadedAt: older } }
    ];
  });
  try {
    const records = await ProfileService.getSkills('candidate-1');
    assert.deepEqual(query.where, { cv: { userId: 'candidate-1' } });
    assert.deepEqual(records.map(item => item.id), ['newer-link', 'other-link']);
  } finally { restore(); }
});

test('deleteSkill scopes deletion to CVs owned by the user and returns 404 for another user\'s skill', async () => {
  let query: any;
  const restore = replaceMethod(prisma.cVSkill as any, 'deleteMany', async (args: any) => { query = args; return { count: 0 }; });
  try {
    await assert.rejects(ProfileService.deleteSkill('candidate-2', 'cvskill-owned-by-1'), (error: any) => error.statusCode === 404);
    assert.deepEqual(query.where, { id: 'cvskill-owned-by-1', cv: { userId: 'candidate-2' } });
  } finally { restore(); }
});
