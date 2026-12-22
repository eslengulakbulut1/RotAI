import '../config/env';
import { prisma } from '../config/prisma';

const normalize = (value: string | null | undefined) => (value || '')
  .toLocaleLowerCase('tr-TR')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/ı/g, 'i')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const isPlaceholder = (value: string | null | undefined) =>
  !normalize(value) || ['belirtilmemis', 'belirtilmedi', 'yok', 'n a', 'na', 'unknown'].includes(normalize(value));
const better = (score: (row: any) => number[], a: any, b: any) => {
  const left = score(a); const right = score(b);
  for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return right[i] - left[i];
  return String(a.id).localeCompare(String(b.id));
};

async function main() {
  const apply = process.argv.includes('--apply');
  const [experiences, educations] = await Promise.all([
    prisma.experience.findMany(),
    prisma.education.findMany()
  ]);
  const experienceGroups = new Map<string, any[]>();
  for (const row of experiences) {
    if (row.cvId && (isPlaceholder(row.company) || isPlaceholder(row.position))) continue;
    if (isPlaceholder(row.company) || isPlaceholder(row.position)) continue;
    const key = `${row.userId}|${normalize(row.company)}|${normalize(row.position)}`;
    experienceGroups.set(key, [...(experienceGroups.get(key) || []), row]);
  }
  const educationGroups = new Map<string, any[]>();
  for (const row of educations) {
    if (row.cvId && isPlaceholder(row.school)) continue;
    if (isPlaceholder(row.school)) continue;
    const key = `${row.userId}|${normalize(row.school)}|${normalize(row.department)}`;
    educationGroups.set(key, [...(educationGroups.get(key) || []), row]);
  }
  const duplicateExperienceGroups = [...experienceGroups.values()].filter(group => group.length > 1);
  const duplicateEducationGroups = [...educationGroups.values()].filter(group => group.length > 1);
  const invalidExperiences = experiences.filter(row => row.cvId && (isPlaceholder(row.company) || isPlaceholder(row.position)));
  const invalidEducations = educations.filter(row => row.cvId && isPlaceholder(row.school));
  const duplicateEducationIds = new Set(duplicateEducationGroups.flatMap(group => group.map(row => row.id)));
  const invalidEducationIds = new Set(invalidEducations.map(row => row.id));
  const placeholderEducationFields = educations.filter(row => row.cvId && !invalidEducationIds.has(row.id) && !duplicateEducationIds.has(row.id) && !isPlaceholder(row.school) &&
    (isPlaceholder(row.department) || isPlaceholder(row.degree) || isPlaceholder(row.period)));
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', scanned: { experiences: experiences.length, educations: educations.length }, duplicateGroups: { experiences: duplicateExperienceGroups.length, educations: duplicateEducationGroups.length }, duplicateRowsToRemove: { experiences: duplicateExperienceGroups.reduce((n, group) => n + group.length - 1, 0), educations: duplicateEducationGroups.reduce((n, group) => n + group.length - 1, 0) }, invalidCvRowsToRemove: { experiences: invalidExperiences.length, educations: invalidEducations.length }, placeholderFieldsToNormalize: placeholderEducationFields.length }, null, 2));
  if (!apply) return;

  await prisma.$transaction(async tx => {
    if (invalidExperiences.length) await tx.experience.deleteMany({ where: { id: { in: invalidExperiences.map(row => row.id) } } });
    if (invalidEducations.length) await tx.education.deleteMany({ where: { id: { in: invalidEducations.map(row => row.id) } } });
    for (const group of duplicateExperienceGroups) {
      const sorted = [...group].sort((a, b) => better(row => [row.cvId == null ? 1 : 0, row.description?.trim().length || 0, row.sourceSnippet?.trim().length || 0, row.period ? 1 : 0], a, b));
      const [keep, ...duplicates] = sorted;
      await tx.experience.update({ where: { id: keep.id }, data: {
        description: keep.description?.trim() ? keep.description : duplicates.find(row => row.description?.trim())?.description || '',
        period: keep.period || duplicates.find(row => row.period)?.period || null,
        startDate: keep.startDate || duplicates.find(row => row.startDate)?.startDate || null,
        endDate: keep.endDate || duplicates.find(row => row.endDate)?.endDate || null,
        isCurrent: keep.isCurrent || duplicates.some(row => row.isCurrent),
        sourceSnippet: keep.sourceSnippet || duplicates.find(row => row.sourceSnippet)?.sourceSnippet || null
      } });
      await tx.experience.deleteMany({ where: { id: { in: duplicates.map(row => row.id) } } });
    }
    for (const group of duplicateEducationGroups) {
      const sorted = [...group].sort((a, b) => better(row => [row.cvId == null ? 1 : 0, !isPlaceholder(row.degree) ? 1 : 0, row.period ? 1 : 0, row.startDate || row.endDate ? 1 : 0, row.sourceSnippet?.trim().length || 0], a, b));
      const [keep, ...duplicates] = sorted;
      await tx.education.update({ where: { id: keep.id }, data: {
        department: isPlaceholder(keep.department) ? duplicates.find(row => !isPlaceholder(row.department))?.department || '' : keep.department,
        degree: isPlaceholder(keep.degree) ? duplicates.find(row => !isPlaceholder(row.degree))?.degree || '' : keep.degree,
        period: keep.period || duplicates.find(row => row.period)?.period || null,
        startDate: keep.startDate || duplicates.find(row => row.startDate)?.startDate || null,
        endDate: keep.endDate || duplicates.find(row => row.endDate)?.endDate || null,
        sourceSnippet: keep.sourceSnippet || duplicates.find(row => row.sourceSnippet)?.sourceSnippet || null
      } });
      await tx.education.deleteMany({ where: { id: { in: duplicates.map(row => row.id) } } });
    }
    for (const row of placeholderEducationFields) await tx.education.update({ where: { id: row.id }, data: {
      department: isPlaceholder(row.department) ? '' : row.department,
      degree: isPlaceholder(row.degree) ? '' : row.degree,
      period: isPlaceholder(row.period) ? null : row.period
    } });
  });
}

main().catch(error => { console.error('Profil kayıtları temizlenemedi:', error); process.exitCode = 1; })
  .finally(async () => prisma.$disconnect());
