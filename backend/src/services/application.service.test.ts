import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../config/prisma';
import { ApplicationService } from './application.service';

function replaceMethod(target: any, method: string, implementation: (...args: any[]) => any) {
  const original = target[method];
  target[method] = implementation;
  return () => { target[method] = original; };
}

function fixture(userId = 'candidate-1', employerId = 'employer-1') {
  return {
    id: 'application-1', userId, status: 'SUBMITTED',
    job: { id: 'job-1', company: { id: 'company-1', userId: employerId } },
    user: { id: userId }
  };
}

test('aday başka adayın başvuru detayını göremez', async () => {
  const restore = replaceMethod(prisma.application as any, 'findUnique', async () => fixture());
  try {
    await assert.rejects(
      ApplicationService.getApplicationById('application-1', 'candidate-2', 'JOB_SEEKER'),
      (error: any) => error.statusCode === 404
    );
  } finally { restore(); }
});

test('aday kendi başvuru detayını görebilir', async () => {
  const restore = replaceMethod(prisma.application as any, 'findUnique', async () => fixture());
  try {
    const application = await ApplicationService.getApplicationById('application-1', 'candidate-1', 'JOB_SEEKER');
    assert.equal(application.id, 'application-1');
  } finally { restore(); }
});

test('işveren başka şirkete ait başvurunun durumunu değiştiremez', async () => {
  const restoreFind = replaceMethod(prisma.application as any, 'findUnique', async () => fixture('candidate-1', 'employer-1'));
  const restoreUpdate = replaceMethod(prisma.application as any, 'update', async () => { throw new Error('update must not be called'); });
  try {
    await assert.rejects(
      ApplicationService.updateApplicationStatus('application-1', 'REJECTED' as any, 'employer-2'),
      (error: any) => error.statusCode === 404
    );
  } finally { restoreFind(); restoreUpdate(); }
});

test('ilan sahibi işveren başvuru durumunu değiştirebilir', async () => {
  const restoreFind = replaceMethod(prisma.application as any, 'findUnique', async () => fixture());
  let notification: any;
  const restoreTransaction = replaceMethod(prisma as any, '$transaction', async (callback: any) => callback({
    application: { update: async ({ data }: any) => ({ ...fixture(), status: data.status, job: { title: 'Backend' } }) },
    notification: { create: async ({ data }: any) => { notification = data; return data; } }
  }));
  try {
    const application = await ApplicationService.updateApplicationStatus('application-1', 'INTERVIEW' as any, 'employer-1');
    assert.equal(application.status, 'INTERVIEW');
    assert.equal(notification.type, 'APPLICATION_STATUS');
    assert.equal(notification.userId, 'candidate-1');
  } finally { restoreFind(); restoreTransaction(); }
});

test('işveren başvuru listesi yalnızca kendi şirketinin ilanlarını sorgular', async () => {
  const originalCompany = (prisma.company as any).findUnique;
  const originalApplications = (prisma.application as any).findMany;
  let query: any;
  (prisma.company as any).findUnique = async () => ({ id: 'company-1' });
  (prisma.application as any).findMany = async (args: any) => { query = args; return []; };
  try {
    await ApplicationService.getApplicationsForUser('employer-1', 'EMPLOYER');
    assert.deepEqual(query.where, { job: { companyId: 'company-1' } });
  } finally { (prisma.company as any).findUnique = originalCompany; (prisma.application as any).findMany = originalApplications; }
});

test('employer application detail selects only safe applicant and CV analysis fields', async () => {
  const original = (prisma.application as any).findUnique;
  let query: any;
  (prisma.application as any).findUnique = async (args: any) => {
    query = args;
    return { id: 'application-1', userId: 'candidate-1', job: { company: { userId: 'employer-1' } }, user: { id: 'candidate-1', email: 'candidate@example.test' } };
  };
  try {
    await ApplicationService.getApplicationById('application-1', 'employer-1', 'EMPLOYER');
    assert.deepEqual(query.include.user.select.id, true);
    assert.deepEqual(query.include.user.select.email, true);
    assert.equal(Object.hasOwn(query.include.user.select, 'passwordHash'), false);
    assert.deepEqual(query.include.user.select.cvs.select.rawText, undefined);
    assert.deepEqual(query.include.user.select.cvs.select.aiAnalyses.select.summary, true);
    assert.equal(Object.hasOwn(query.include.user.select.cvs.select.aiAnalyses.select, 'rawResponse'), false);
  } finally { (prisma.application as any).findUnique = original; }
});
