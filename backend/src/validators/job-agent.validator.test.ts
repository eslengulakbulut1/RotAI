import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getAgentJobsSchema, updateAgentPreferencesSchema } from './job-agent.validator';

test('agent preferences accept bounded scores and only supported portals', () => {
  assert.equal(updateAgentPreferencesSchema.safeParse({ body: { minMatchScore: 80, targetPortals: ['LinkedIn'], autoApplyEnabled: true } }).success, true);
  assert.equal(updateAgentPreferencesSchema.safeParse({ body: { minMatchScore: 49 } }).success, false);
  assert.equal(updateAgentPreferencesSchema.safeParse({ body: { targetPortals: ['Unknown portal'] } }).success, false);
});

test('discovered job filters coerce minScore while validating allowed status', () => {
  const parsed = getAgentJobsSchema.safeParse({ query: { status: 'APPLIED', minScore: '75' } });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.query.minScore, 75);
  assert.equal(getAgentJobsSchema.safeParse({ query: { status: 'OTHER' } }).success, false);
});

test('n8n notification accepts numeric matchScore values as strings and numbers', () => {
  const { n8nNotifySchema } = require('./job-agent.validator') as typeof import('./job-agent.validator');
  for (const matchScore of ['88', 88]) {
    const parsed = n8nNotifySchema.safeParse({ body: { userId: 'user-1', jobTitle: 'Backend Engineer', company: 'Acme', matchScore } });
    assert.equal(parsed.success, true);
    if (parsed.success) assert.equal(parsed.data.body.matchScore, 88);
  }
  assert.equal(n8nNotifySchema.safeParse({ body: { userId: 'user-1', jobTitle: 'Backend Engineer', company: 'Acme', matchScore: 'not-a-number' } }).success, false);
});
