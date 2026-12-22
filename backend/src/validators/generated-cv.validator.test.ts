import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findUnknownGeneratedCVEvidenceIds, generatedCVContentSchema } from './generated-cv.validator';

const validContent = {
  personalInfo: {
    firstName: 'Ada', lastName: 'Yılmaz', email: 'ada@example.com', phone: null,
    location: null, linkedIn: null, website: null
  },
  personalInfoEvidence: { firstName: ['profile:firstName'], lastName: ['profile:lastName'], email: ['cv:email'] },
  professionalSummary: 'React ve TypeScript ile arayüz geliştirme deneyimi.',
  professionalSummaryEvidenceIds: ['experience:exp-1', 'skill:skill-1'],
  skills: [{ name: 'React', category: 'Frontend', level: 'Intermediate', sourceEvidenceIds: ['skill:skill-1'] }],
  experiences: [{
    position: 'Frontend Developer', company: 'Example', period: '2022-2024', description: 'Web arayüzleri geliştirdi.',
    achievements: [{ text: 'React arayüzü geliştirdi.', sourceEvidenceIds: ['experience:exp-1'] }],
    sourceEvidenceIds: ['experience:exp-1']
  }],
  education: [], projects: [], certificates: [], languages: []
};

test('generated CV common schema accepts evidence-linked content', () => {
  const parsed = generatedCVContentSchema.safeParse(validContent);
  assert.equal(parsed.success, true);
});

test('generated CV common schema rejects claims without source evidence references', () => {
  const parsed = generatedCVContentSchema.safeParse({
    ...validContent,
    skills: [{ name: 'Python', category: 'Backend', level: null, sourceEvidenceIds: [] }]
  });
  assert.equal(parsed.success, false);
});

test('generated CV common schema rejects unknown properties and malformed email', () => {
  assert.equal(generatedCVContentSchema.safeParse({ ...validContent, inventedSection: [] }).success, false);
  assert.equal(generatedCVContentSchema.safeParse({
    ...validContent,
    personalInfo: { ...validContent.personalInfo, email: 'not-an-email' }
  }).success, false);
});

test('generated CV common schema requires evidence for populated personal fields', () => {
  const parsed = generatedCVContentSchema.safeParse({
    ...validContent,
    personalInfoEvidence: { lastName: ['profile:lastName'], email: ['cv:email'] }
  });
  assert.equal(parsed.success, false);
});

test('generated CV common schema permits a genuinely empty source summary and empty sections', () => {
  const parsed = generatedCVContentSchema.safeParse({
    ...validContent,
    personalInfo: { firstName: null, lastName: null, email: null, phone: null, location: null, linkedIn: null, website: null },
    personalInfoEvidence: {}, professionalSummary: '', professionalSummaryEvidenceIds: [],
    skills: [], experiences: [], education: [], projects: [], certificates: [], languages: []
  });
  assert.equal(parsed.success, true);
});

test('generated CV evidence references can be checked against the immutable source snapshot', () => {
  const content = generatedCVContentSchema.parse(validContent);
  assert.deepEqual(findUnknownGeneratedCVEvidenceIds(content, ['profile:firstName', 'profile:lastName', 'cv:email', 'experience:exp-1']), ['skill:skill-1']);
});
