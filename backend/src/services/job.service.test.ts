import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../config/prisma';
import { JobService } from './job.service';

test('public job detail query does not include applications or applicant profiles', async () => {
  const original = (prisma.job as any).findUnique;
  let query: any;
  (prisma.job as any).findUnique = async (args: any) => {
    query = args;
    return { id: 'job-1', title: 'Frontend Engineer', company: { name: 'Example' }, jobSkills: [], _count: { applications: 1 } };
  };
  try {
    const result = await JobService.getJobById('job-1');
    assert.equal(Object.hasOwn(query.include, 'applications'), false);
    assert.equal(JSON.stringify(result).includes('profile'), false);
    assert.equal(JSON.stringify(result).includes('candidate'), false);
  } finally { (prisma.job as any).findUnique = original; }
});

test('employer job listing is scoped to the authenticated company and includes application counts', async () => {
  const original = (prisma.job as any).findMany;
  let query: any;
  (prisma.job as any).findMany = async (args: any) => { query = args; return []; };
  try {
    await JobService.getJobsForEmployer('employer-1');
    assert.deepEqual(query.where, { company: { userId: 'employer-1' } });
    assert.equal(query.include._count.select.applications, true);
  } finally { (prisma.job as any).findMany = original; }
});

test('employer cannot update another company job', async () => {
  const original = (prisma.job as any).findUnique;
  let updateCalled = false;
  (prisma.job as any).findUnique = async () => ({ id: 'job-1', company: { userId: 'employer-1' }, jobSkills: [] });
  const originalUpdate = (prisma.job as any).update;
  (prisma.job as any).update = async () => { updateCalled = true; };
  try {
    await assert.rejects(JobService.updateJob('employer-2', 'job-1', { status: 'CLOSED' }), (error: any) => error.statusCode === 403);
    assert.equal(updateCalled, false);
  } finally { (prisma.job as any).findUnique = original; (prisma.job as any).update = originalUpdate; }
});
