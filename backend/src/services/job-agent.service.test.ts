import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../config/prisma';
import { JobAgentService } from './job-agent.service';

function replace(target: any, key: string, value: any) { const old = target[key]; target[key] = value; return () => { target[key] = old; }; }

test('agent preferences never return encrypted portal credentials', async () => {
  const restore = replace((prisma as any).agentPreference, 'upsert', async () => ({ id: 'pref', userId: 'user', targetRoles: [], preferredLocations: [], targetPortals: [], minMatchScore: 75, autoApplyEnabled: false, portalCredentialsEncrypted: 'ciphertext', isActive: true, lastScannedAt: null }));
  try {
    const preference = await JobAgentService.getOrCreatePreferences('user');
    assert.equal((preference as any).portalCredentialsEncrypted, undefined);
    assert.equal((preference as any).hasPortalCredentials, true);
  } finally { restore(); }
});

test('portal credentials are encrypted before persistence and not returned', async () => {
  const previous = process.env.AGENT_ENCRYPTION_KEY;
  process.env.AGENT_ENCRYPTION_KEY = 'test-key';
  let stored: any;
  const restoreUpsert = replace((prisma as any).agentPreference, 'upsert', async () => ({ id: 'pref' }));
  const restoreUpdate = replace((prisma as any).agentPreference, 'update', async ({ data }: any) => { stored = data; return { id: 'pref', userId: 'user', targetRoles: [], preferredLocations: [], targetPortals: [], minMatchScore: 75, autoApplyEnabled: false, portalCredentialsEncrypted: data.portalCredentialsEncrypted, isActive: true, lastScannedAt: null }; });
  try {
    const result: any = await JobAgentService.updatePreferences('user', { portalCredentials: 'private-cookie' });
    assert.notEqual(stored.portalCredentialsEncrypted, 'private-cookie');
    assert.match(stored.portalCredentialsEncrypted, /^v1:/);
    assert.equal(result.portalCredentialsEncrypted, undefined);
  } finally {
    restoreUpdate(); restoreUpsert();
    if (previous === undefined) delete process.env.AGENT_ENCRYPTION_KEY; else process.env.AGENT_ENCRYPTION_KEY = previous;
  }
});

test('a user cannot apply to another user discovered job', async () => {
  const restore = replace((prisma as any).discoveredJob, 'findFirst', async ({ where }: any) => { assert.deepEqual(where, { id: 'job', userId: 'candidate-a' }); return null; });
  try { await assert.rejects(JobAgentService.applyToJob('candidate-a', 'job'), (error: any) => error.statusCode === 404); }
  finally { restore(); }
});

test('skip operation is scoped to its owner and never skips applied jobs', async () => {
  let where: any;
  const restore = replace((prisma as any).discoveredJob, 'updateMany', async (args: any) => { where = args.where; return { count: 0 }; });
  try {
    await assert.rejects(JobAgentService.skipJob('candidate-a', 'job'), (error: any) => error.statusCode === 404);
    assert.deepEqual(where, { id: 'job', userId: 'candidate-a', status: { not: 'APPLIED' } });
  } finally { restore(); }
});

test('scanJobsForUser posts to SCRAPER_SERVICE_URL/scrape-jobs with expected body and scores jobs with CV skills', async () => {
  const prevUrl = process.env.SCRAPER_SERVICE_URL;
  process.env.SCRAPER_SERVICE_URL = 'http://localhost:8001';
  const oldFetch = globalThis.fetch;
  let fetchUrl = '';
  let fetchBody: any;
  const savedJobs: any[] = [];
  const restoreFns = [
    () => {
      globalThis.fetch = oldFetch;
      if (prevUrl === undefined) delete process.env.SCRAPER_SERVICE_URL; else process.env.SCRAPER_SERVICE_URL = prevUrl;
    },
    replace((prisma as any).agentPreference, 'upsert', async () => ({
      id: 'pref-1', userId: 'user-1', targetRoles: ['Backend Engineer'], preferredLocations: ['İstanbul'],
      targetPortals: ['LinkedIn'], minMatchScore: 70, autoApplyEnabled: false, isActive: true, portalCredentialsEncrypted: null
    })),
    replace((prisma as any).agentPreference, 'update', async () => ({})),
    replace((prisma as any).cV, 'findFirst', async () => ({
      id: 'cv-1',
      aiAnalyses: [{
        rawResponse: {
          summary: 'Backend dev',
          skills: [{ name: 'Python', standardizedName: 'python', category: 'technical', evidenceText: 'FastAPI API', confidence: 0.9 }, { name: 'PostgreSQL', standardizedName: 'postgresql', category: 'technical', evidenceText: 'DB', confidence: 0.9 }],
          experiences: [], educations: [], projects: [], certificates: [],
          scoreBreakdown: { sectionCompleteness: 80, detailClarity: 80, evidenceSupport: 80, achievementClarity: 80, organization: 80 },
          scoreRationale: 'Test', strengths: [], weaknesses: [], recommendations: [], overallScore: 80
        }
      }],
      cvSkills: [], projects: [], experiences: [], user: { profile: { firstName: 'Ada', lastName: 'Yılmaz' } }
    })),
    replace((prisma as any).discoveredJob, 'findFirst', async () => null),
    replace((prisma as any).discoveredJob, 'create', async ({ data }: any) => {
      const record = { id: `job-${savedJobs.length + 1}`, ...data };
      savedJobs.push(record);
      return record;
    })
  ];
  globalThis.fetch = (async (url: any, init: any) => {
    fetchUrl = String(url);
    fetchBody = JSON.parse(init.body);
    return {
      ok: true,
      json: async () => ({
        jobs: [{
          externalId: 'li-1', portal: 'LinkedIn', title: 'Python Backend Engineer', company: 'TechCo',
          location: 'İstanbul', jobUrl: 'https://linkedin.com/jobs/view/1',
          description: 'Looking for Python, PostgreSQL and Docker experience.'
        }]
      })
    } as Response;
  }) as any;

  try {
    const result = await JobAgentService.scanJobsForUser('user-1');
    assert.equal(fetchUrl, 'http://localhost:8001/scrape-jobs');
    assert.deepEqual(fetchBody, {
      targetRoles: ['Backend Engineer'],
      preferredLocations: ['İstanbul'],
      targetPortals: ['LinkedIn'],
      skills: ['Python', 'PostgreSQL'],
      limit: 12
    });
    assert.equal(result.scannedCount, 1);
    assert.equal(result.newJobsCount, 1);
    assert.equal(savedJobs[0].portal, 'LinkedIn');
    assert.ok(savedJobs[0].matchScore > 0 && savedJobs[0].matchScore < 100);
    assert.deepEqual(savedJobs[0].matchedSkills, ['Python', 'PostgreSQL']);
    assert.deepEqual(savedJobs[0].missingSkills, ['Docker']);
  } finally { restoreFns.reverse().forEach(fn => fn()); }
});

test('JobAgentService.scoreJob computes multi-dimensional scores and XAI matchReason across 4 weighted metrics', () => {
  const candidate = {
    skills: ['Python', 'FastAPI', 'PostgreSQL', 'React'],
    projects: [{ title: 'API Gateway', description: 'Built with Python and FastAPI on PostgreSQL', technologies: ['Python', 'FastAPI', 'PostgreSQL'] }],
    experiences: [{ position: 'Backend Software Engineer', company: 'Acme', description: 'Developed Python REST APIs' }],
    educations: [{ school: 'ITU', department: 'Computer Engineering' }],
    location: 'İstanbul',
    title: 'Backend Software Engineer'
  };
  const prefs = { targetRoles: ['Backend Software Engineer'], preferredLocations: ['İstanbul', 'Uzaktan'] };

  const strongJob = JobAgentService.scoreJob({
    portal: 'LinkedIn', title: 'Backend Software Engineer', company: 'TechA', location: 'İstanbul (Uzaktan)',
    jobUrl: 'https://linkedin.com/jobs/view/1',
    description: 'Seeking Backend Software Engineer with Python, FastAPI, PostgreSQL and Docker.',
    extractedSkills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker']
  }, candidate, prefs);

  const weakJob = JobAgentService.scoreJob({
    portal: 'LinkedIn', title: 'Java Spring Boot Developer', company: 'TechB', location: 'İzmir',
    jobUrl: 'https://linkedin.com/jobs/view/2',
    description: 'Java, Spring Boot, Kafka and Kubernetes required.',
    extractedSkills: ['Java', 'Spring Boot', 'Kafka', 'Kubernetes']
  }, candidate, prefs);

  assert.ok(strongJob.matchScore > weakJob.matchScore);
  assert.ok(strongJob.matchScore >= 75 && strongJob.matchScore <= 95);
  assert.deepEqual(strongJob.matchedSkills, ['Python', 'FastAPI', 'PostgreSQL']);
  assert.deepEqual(strongJob.missingSkills, ['Docker']);
  assert.match(strongJob.matchReason, /Python, FastAPI, PostgreSQL/);
  assert.match(strongJob.matchReason, /Docker/);
  assert.equal(weakJob.matchedSkills.length, 0);
  assert.deepEqual(weakJob.missingSkills, ['Java', 'Spring Boot', 'Kafka', 'Kubernetes']);
});

test('verifyN8nSecret validates x-n8n-secret and runCronScan aggregates active user scans', async () => {
  const prevSecret = process.env.N8N_WEBHOOK_SECRET;
  process.env.N8N_WEBHOOK_SECRET = 'test-n8n-secret';
  const restorePrefs = replace((prisma as any).agentPreference, 'findMany', async () => [
    { userId: 'u1', minMatchScore: 80, user: { email: 'u1@example.test' } },
    { userId: 'u2', minMatchScore: 75, user: { email: 'u2@example.test' } }
  ]);
  const restorePending = replace((prisma as any).discoveredJob, 'findMany', async ({ where, take }: any) => where.userId === 'u1' && take === 3 ? [
    { id: 'j1', userId: 'u1', portal: 'LinkedIn', title: 'Senior Python', company: 'Acme', location: 'Remote', jobUrl: 'https://linkedin.com/jobs/1', matchScore: 90, matchReason: 'Strong skills', status: 'DISCOVERED' }
  ] : []);
  const restoreScan = replace(JobAgentService, 'scanJobsForUser', async (userId: string) => {
    if (userId === 'u2') throw { statusCode: 409, message: 'No CV' };
    return {
      scannedCount: 2,
      newJobsCount: 0,
      jobs: [
        { id: 'j1', userId: 'u1', portal: 'LinkedIn', title: 'Senior Python', company: 'Acme', location: 'Remote', jobUrl: 'https://linkedin.com/jobs/1', matchScore: 90, status: 'DISCOVERED' },
        { id: 'j2', userId: 'u1', portal: 'LinkedIn', title: 'Junior QA', company: 'Beta', location: 'Remote', jobUrl: 'https://linkedin.com/jobs/2', matchScore: 50, status: 'DISCOVERED' }
      ]
    };
  });
  try {
    assert.throws(() => JobAgentService.verifyN8nSecret('wrong'), (err: any) => err.statusCode === 401);
    assert.doesNotThrow(() => JobAgentService.verifyN8nSecret('test-n8n-secret'));
    const summary = await JobAgentService.runCronScan();
    assert.equal(summary.scannedUsers, 1);
    assert.equal(summary.totalNewJobs, 0);
    assert.equal(summary.highMatchCount, 1);
    assert.equal(summary.highMatchJobs[0].id, 'j1');
    assert.equal(summary.highMatchJobs[0].email, 'u1@example.test');
  } finally {
    restoreScan();
    restorePending();
    restorePrefs();
    if (prevSecret === undefined) delete process.env.N8N_WEBHOOK_SECRET; else process.env.N8N_WEBHOOK_SECRET = prevSecret;
  }
});

test('POST /api/agent/n8n-notify rejects invalid x-n8n-secret with 401 and creates unread notification for valid request', async () => {
  const prevSecret = process.env.N8N_WEBHOOK_SECRET;
  const prevJwt = process.env.JWT_SECRET;
  process.env.N8N_WEBHOOK_SECRET = 'test-n8n-secret';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
  const { createApp } = require('../app') as typeof import('../app.js');

  let createdNotification: any;
  const restoreUser = replace((prisma as any).user, 'findUnique', async ({ where }: any) => (
    where.id === 'user-123' ? { id: 'user-123', email: 'ada@example.com' } : null
  ));
  const restoreNotif = replace((prisma as any).notification, 'create', async ({ data }: any) => {
    createdNotification = data;
    return { id: 'notif-999', ...data };
  });
  let markedJobAsNotified: any;
  const restoreJob = replace((prisma as any).discoveredJob, 'updateMany', async (args: any) => { markedJobAsNotified = args; return { count: 1 }; });
  const restoreTransaction = replace(prisma as any, '$transaction', async (callback: any) => callback(prisma));

  const server = createApp().listen(0);
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const unauthorizedRes = await fetch(`${baseUrl}/api/agent/n8n-notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-n8n-secret': 'wrong-secret' },
      body: JSON.stringify({ userId: 'user-123', jobTitle: 'Backend Engineer', company: 'Acme', matchScore: 88 })
    });
    assert.equal(unauthorizedRes.status, 401);

    const okRes = await fetch(`${baseUrl}/api/agent/n8n-notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-n8n-secret': 'test-n8n-secret' },
      body: JSON.stringify({
        userId: 'user-123',
        email: 'ada@example.com',
        jobTitle: 'Backend Engineer',
        company: 'Acme Tech',
        portal: 'LinkedIn',
        matchScore: 88,
        jobUrl: 'https://www.linkedin.com/jobs/view/123',
        matchReason: 'Python ve FastAPI yetkinlikleri doğrulandı.'
      })
    });
    assert.equal(okRes.status, 201);
    const json = await okRes.json();
    assert.deepEqual(json, { success: true, notificationId: 'notif-999' });
    assert.equal(createdNotification.userId, 'user-123');
    assert.equal(createdNotification.title, 'Yeni Yüksek Uyumlu İlan: %88 - Backend Engineer (Acme Tech)');
    assert.equal(createdNotification.message, 'Python ve FastAPI yetkinlikleri doğrulandı.');
    assert.equal(createdNotification.isRead, false);
    assert.equal(createdNotification.link, '/seeker/agent');
    assert.equal(markedJobAsNotified.where.jobUrl, 'https://www.linkedin.com/jobs/view/123');
    assert.ok(markedJobAsNotified.data.notifiedAt instanceof Date);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    restoreNotif();
    restoreJob();
    restoreTransaction();
    restoreUser();
    if (prevSecret === undefined) delete process.env.N8N_WEBHOOK_SECRET; else process.env.N8N_WEBHOOK_SECRET = prevSecret;
    if (prevJwt === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = prevJwt;
  }
});

test('approveAndApplyToJob rejects non-owner with 404 and approves READY_TO_APPLY jobs with webhook', async () => {
  const restoreNotFound = replace((prisma as any).discoveredJob, 'findFirst', async () => null);
  try {
    await assert.rejects(JobAgentService.approveAndApplyToJob('other-user', 'job-1'), (err: any) => err.statusCode === 404);
  } finally { restoreNotFound(); }

  let updatedData: any;
  let createdNotif: any;
  let webhookPayload: any;
  const restoreFns = [
    replace((prisma as any).discoveredJob, 'findFirst', async () => ({
      id: 'job-1', userId: 'user-1', portal: 'LinkedIn', title: 'Backend Engineer', company: 'TechCo',
      jobUrl: 'https://linkedin.com/jobs/view/1', description: 'Python', matchScore: 90,
      status: 'READY_TO_APPLY', generatedCoverLetter: 'Hazır ön yazı'
    })),
    replace((prisma as any).cV, 'findFirst', async () => ({
      id: 'cv-1',
      aiAnalyses: [{
        rawResponse: {
          summary: 'Dev', skills: [{ name: 'Python', standardizedName: 'python', category: 'technical', evidenceText: 'API', confidence: 0.9 }],
          experiences: [], educations: [], projects: [], certificates: [],
          scoreBreakdown: { sectionCompleteness: 80, detailClarity: 80, evidenceSupport: 80, achievementClarity: 80, organization: 80 },
          scoreRationale: 'Ok', strengths: [], weaknesses: [], recommendations: [], overallScore: 80
        }
      }],
      cvSkills: [], projects: [], experiences: [], user: { email: 'ada@example.com', profile: { firstName: 'Ada', lastName: 'Yılmaz' } }
    })),
    replace(prisma as any, '$transaction', async (cb: any) => cb(prisma)),
    replace((prisma as any).discoveredJob, 'updateMany', async ({ data }: any) => { updatedData = data; return { count: 1 }; }),
    replace((prisma as any).discoveredJob, 'findUniqueOrThrow', async () => ({
      id: 'job-1', userId: 'user-1', title: 'Backend Engineer', company: 'TechCo', matchScore: 90, status: 'APPLIED', autoApplied: true
    })),
    replace((prisma as any).notification, 'create', async ({ data }: any) => { createdNotif = data; return { id: 'n-1', ...data }; }),
    replace(JobAgentService, 'postAutoApplyWebhook', async (payload: any) => { webhookPayload = payload; })
  ];
  try {
    const result = await JobAgentService.approveAndApplyToJob('user-1', 'job-1');
    assert.equal(result.status, 'APPLIED');
    assert.equal(result.autoApplied, true);
    assert.equal(updatedData.status, 'APPLIED');
    assert.equal(updatedData.autoApplied, true);
    assert.equal(createdNotif.link, '/seeker/agent?tab=auto_applied');
    assert.equal(webhookPayload.event, 'auto_apply');
    assert.equal(webhookPayload.jobId, 'job-1');
  } finally { restoreFns.reverse().forEach(fn => fn()); }
});
