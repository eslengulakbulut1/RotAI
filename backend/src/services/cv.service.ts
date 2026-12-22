import fs from 'fs';
import { prisma } from '../config/prisma';
import { PdfService } from './pdf.service';
import { AiService, type CvAnalysisOutput } from './ai.service';

const VLM_PROVIDER_NAME = 'Qwen2.5-VL-7B (Custom QLoRA)';
const normalizeProfileValue = (value: string | null | undefined) => (value || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
const isMissingProfileValue = (value: string | null | undefined) => !normalizeProfileValue(value) || ['belirtilmemis', 'belirtilmedi', 'yok', 'n a', 'na', 'unknown'].includes(normalizeProfileValue(value));

function uniqueAnalysisSkills(skills: CvAnalysisOutput['skills']) {
  const unique = new Map<string, CvAnalysisOutput['skills'][number]>();
  for (const skill of skills) {
    const key = normalizeProfileValue(skill.standardizedName || skill.name);
    if (!key) continue;
    const previous = unique.get(key);
    if (!previous || (skill.confidence || 0) > (previous.confidence || 0)) unique.set(key, skill);
  }
  return [...unique.values()];
}

async function resolveSkill(tx: any, skillCache: any[], skill: CvAnalysisOutput['skills'][number]) {
  const skillName = (skill.standardizedName || skill.name).trim();
  const key = normalizeProfileValue(skillName);
  const existing = skillCache.find(item => normalizeProfileValue(item.name) === key || normalizeProfileValue(item.standardizedName) === key);
  if (existing) return existing;
  const created = await tx.skill.upsert({
    where: { name: skillName },
    update: { category: skill.category || 'General', standardizedName: skill.standardizedName || skillName },
    create: { name: skillName, standardizedName: skill.standardizedName || skillName, category: skill.category || 'General' }
  });
  skillCache.push(created);
  return created;
}

async function deduplicateProfileRecords(tx: any, userId: string) {
  const experiences = await tx.experience.findMany({ where: { userId } });
  const invalidExtractedExperiences = experiences.filter((item: any) => item.cvId && (isMissingProfileValue(item.company) || isMissingProfileValue(item.position))).map((item: any) => item.id);
  if (invalidExtractedExperiences.length) await tx.experience.deleteMany({ where: { userId, id: { in: invalidExtractedExperiences } } });
  const experienceGroups = new Map<string, any[]>();
  for (const item of experiences.filter((item: any) => !invalidExtractedExperiences.includes(item.id))) {
    if (isMissingProfileValue(item.company) || isMissingProfileValue(item.position)) continue;
    const key = `${normalizeProfileValue(item.company)}|${normalizeProfileValue(item.position)}`;
    experienceGroups.set(key, [...(experienceGroups.get(key) || []), item]);
  }
  for (const group of experienceGroups.values()) if (group.length > 1) {
    const score = (item: any) => [item.cvId == null ? 1 : 0, item.description?.trim().length || 0, item.sourceSnippet?.trim().length || 0, item.period ? 1 : 0];
    group.sort((a, b) => { const x = score(a); const y = score(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return String(a.id).localeCompare(String(b.id)); });
    const [keep, ...duplicates] = group;
    const merged = {
      description: keep.description?.trim() ? keep.description : duplicates.find(item => item.description?.trim())?.description || '',
      period: keep.period || duplicates.find(item => item.period)?.period || null,
      sourceSnippet: keep.sourceSnippet || duplicates.find(item => item.sourceSnippet)?.sourceSnippet || null
    };
    await tx.experience.update({ where: { id: keep.id }, data: merged });
    await tx.experience.deleteMany({ where: { userId, id: { in: duplicates.map(item => item.id) } } });
  }

  const educations = await tx.education.findMany({ where: { userId } });
  const invalidExtractedEducations = educations.filter((item: any) => item.cvId && isMissingProfileValue(item.school)).map((item: any) => item.id);
  if (invalidExtractedEducations.length) await tx.education.deleteMany({ where: { userId, id: { in: invalidExtractedEducations } } });
  const educationGroups = new Map<string, any[]>();
  for (const item of educations.filter((item: any) => !invalidExtractedEducations.includes(item.id))) {
    if (isMissingProfileValue(item.school)) continue;
    const key = `${normalizeProfileValue(item.school)}|${normalizeProfileValue(item.department)}`;
    educationGroups.set(key, [...(educationGroups.get(key) || []), item]);
  }
  for (const group of educationGroups.values()) if (group.length > 1) {
    const score = (item: any) => [item.cvId == null ? 1 : 0, item.degree && !isMissingProfileValue(item.degree) ? 1 : 0, item.period ? 1 : 0, item.sourceSnippet?.trim().length || 0];
    group.sort((a, b) => { const x = score(a); const y = score(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return String(a.id).localeCompare(String(b.id)); });
    const [keep, ...duplicates] = group;
    await tx.education.update({ where: { id: keep.id }, data: {
      degree: isMissingProfileValue(keep.degree) ? duplicates.find(item => !isMissingProfileValue(item.degree))?.degree || keep.degree : keep.degree,
      period: keep.period || duplicates.find(item => item.period)?.period || null,
      sourceSnippet: keep.sourceSnippet || duplicates.find(item => item.sourceSnippet)?.sourceSnippet || null
    } });
    await tx.education.deleteMany({ where: { userId, id: { in: duplicates.map(item => item.id) } } });
  }
}

async function persistExtractedProfileRecords(tx: any, userId: string, cvId: string, analysis: CvAnalysisOutput) {
  for (const edu of analysis.educations) {
    if (isMissingProfileValue(edu.school)) continue;
    const department = isMissingProfileValue(edu.department) ? 'Belirtilmemiş' : edu.department.trim();
    const existing = await tx.education.findFirst({ where: { userId, school: { equals: edu.school.trim(), mode: 'insensitive' }, department: { equals: department, mode: 'insensitive' } } });
    const data = { school: edu.school.trim(), department, degree: isMissingProfileValue(edu.degree) ? 'Belirtilmemiş' : edu.degree!, period: isMissingProfileValue(edu.period) ? null : edu.period!, sourceSnippet: edu.sourceSnippet || null };
    if (existing) await tx.education.update({ where: { id: existing.id }, data: {
      school: isMissingProfileValue(existing.school) ? data.school : existing.school,
      department: isMissingProfileValue(existing.department) ? data.department : existing.department,
      degree: isMissingProfileValue(existing.degree) ? data.degree : existing.degree,
      period: existing.period || data.period, sourceSnippet: existing.sourceSnippet || data.sourceSnippet
    } });
    else await tx.education.create({ data: { ...data, userId, cvId } });
  }
  for (const exp of analysis.experiences) {
    if (isMissingProfileValue(exp.company) || isMissingProfileValue(exp.position)) continue;
    const existing = await tx.experience.findFirst({ where: { userId, company: { equals: exp.company.trim(), mode: 'insensitive' }, position: { equals: exp.position.trim(), mode: 'insensitive' } } });
    const data = { company: exp.company.trim(), position: exp.position.trim(), description: exp.description || '', period: isMissingProfileValue(exp.period) ? null : exp.period!, isCurrent: exp.isCurrent ?? false, sourceSnippet: exp.sourceSnippet || null };
    if (existing) await tx.experience.update({ where: { id: existing.id }, data: {
      company: isMissingProfileValue(existing.company) ? data.company : existing.company,
      position: isMissingProfileValue(existing.position) ? data.position : existing.position,
      description: data.description || existing.description, period: data.period || existing.period,
      isCurrent: data.isCurrent || existing.isCurrent, sourceSnippet: data.sourceSnippet || existing.sourceSnippet
    } });
    else await tx.experience.create({ data: { ...data, userId, cvId } });
  }
  for (const project of analysis.projects) {
    const existing = await tx.project.findFirst({ where: { userId, title: { equals: project.title, mode: 'insensitive' } } });
    if (!existing) await tx.project.create({ data: { userId, cvId, title: project.title, description: project.description || null, technologies: project.technologies || [], link: project.link || null, sourceSnippet: project.sourceSnippet || null } });
  }
  for (const cert of analysis.certificates) {
    const existing = await tx.certificate.findFirst({ where: { userId, name: { equals: cert.name, mode: 'insensitive' }, issuer: cert.issuer || null, period: cert.period || null } });
    if (!existing) await tx.certificate.create({ data: { userId, cvId, name: cert.name, issuer: cert.issuer || null, period: cert.period || null, sourceSnippet: cert.sourceSnippet || null } });
  }

  await deduplicateProfileRecords(tx, userId);

  const profile = await tx.profile.findUnique({ where: { userId } });
  if (profile) {
    const extracted = analysis.personalInfo || {};
    const changes: Record<string, string> = {};
    if (!profile.firstName?.trim() && extracted.firstName) changes.firstName = extracted.firstName;
    if (!profile.lastName?.trim() && extracted.lastName) changes.lastName = extracted.lastName;
    if (!profile.phone?.trim() && extracted.phone) changes.phone = extracted.phone;
    if (!profile.location?.trim() && extracted.location) changes.location = extracted.location;
    if (Object.keys(changes).length) await tx.profile.update({ where: { userId }, data: changes });
  }
}

export class CvService {
  /**
   * Uploads and executes real AI analysis on a PDF CV.
   */
  static async uploadAndAnalyzeCv(userId: string, file: Express.Multer.File) {
    if (!file) {
      throw { statusCode: 400, message: 'Lütfen bir PDF dosyası seçin.' };
    }

    // Verify user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true }
    });

    if (!user) {
      throw { statusCode: 404, message: 'Kullanıcı bulunamadı.' };
    }

    const cvRecord = await prisma.cV.create({
      data: {
        userId, fileName: file.originalname, filePath: file.path, fileType: file.mimetype,
        fileSize: file.size, analysisStatus: 'PENDING', overallScore: 0
      }
    });
    let extractedText = '';
    try {
      // 1. Optional best-effort text extraction for rawText storage (scanned/image PDFs return "")
      await prisma.cV.update({ where: { id: cvRecord.id }, data: { analysisStatus: 'EXTRACTING' } });
      extractedText = await PdfService.tryExtractTextFromFile(file.path);
      await prisma.cV.update({ where: { id: cvRecord.id }, data: { rawText: extractedText || null, analysisStatus: 'PROCESSING' } });
    } catch (pdfError: any) {
      const safeMessage = typeof pdfError?.message === 'string' ? pdfError.message : 'PDF dosyası okunamadı; CV analizi tamamlanamadı.';
      await prisma.$transaction([
        prisma.cV.update({ where: { id: cvRecord.id }, data: { analysisStatus: 'FAILED', errorMessage: safeMessage, overallScore: 0 } }),
        prisma.aIAnalysis.create({ data: { cvId: cvRecord.id, status: 'FAILED', provider: VLM_PROVIDER_NAME, score: 0, summary: '', errorMessage: safeMessage } })
      ]);
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      throw { statusCode: pdfError?.statusCode || 422, message: safeMessage };
    }

    const attempt = await prisma.aIAnalysis.create({
      data: { cvId: cvRecord.id, status: 'PROCESSING', provider: VLM_PROVIDER_NAME, score: 0, summary: '' }
    });

    // 2. Perform VLM Analysis directly on PDF
    let aiResult;
    try {
      aiResult = await AiService.analyzeCvPdf(file.path);
    } catch (aiError: any) {
      const safeMessage = typeof aiError?.message === 'string' ? aiError.message : 'VLM analizi tamamlanamadı.';
      await prisma.$transaction([
        prisma.cV.update({ where: { id: cvRecord.id }, data: { analysisStatus: 'FAILED', overallScore: 0, errorMessage: safeMessage } }),
        prisma.aIAnalysis.update({ where: { id: attempt.id }, data: { status: 'FAILED', errorMessage: safeMessage } })
      ]);
      throw aiError;
    }

    const { data: analysis, provider, model } = aiResult;
    if (!analysis.summary?.trim()) {
      try {
        analysis.summary = await AiService.generateCvProfessionalSummary(analysis as unknown as Record<string, unknown>);
      } catch (error) {
        console.warn('[CV_SUMMARY_GENERATION_FAILED]', error instanceof Error ? error.message : error);
      }
    }

    // 3. Save all extracted structured data atomically in a transaction
    await prisma.cV.update({ where: { id: cvRecord.id }, data: { analysisStatus: 'SAVING' } });
    try {
      await prisma.$transaction(async (tx) => {
      const cvId = cvRecord.id;
      await tx.cV.update({ where: { id: cvId }, data: { analysisStatus: 'COMPLETED', overallScore: analysis.overallScore, errorMessage: null } });

      // Save / Upsert Skills & CVSkills
      const skillCache = await tx.skill.findMany();
      for (const s of uniqueAnalysisSkills(analysis.skills)) {
        const skill = await resolveSkill(tx, skillCache, s);
        await tx.cVSkill.upsert({
          where: { cvId_skillId: { cvId, skillId: skill.id } },
          update: { level: s.level || 'Belirtilmemiş', source: 'EXTRACTED', evidenceText: s.evidenceText || null, section: s.section || null, confidence: s.confidence ?? 1.0 },
          create: { cvId, skillId: skill.id, level: s.level || 'Belirtilmemiş', source: 'EXTRACTED', evidenceText: s.evidenceText || null, section: s.section || null, confidence: s.confidence ?? 1.0 }
        });
      }

      await persistExtractedProfileRecords(tx, userId, cvId, analysis);

      // Save AIAnalysis record
      await tx.aIAnalysis.update({
        where: { id: attempt.id },
        data: {
          status: 'COMPLETED',
          provider,
          modelName: model,
          version: '1.0',
          score: analysis.overallScore,
          summary: analysis.summary,
          strengths: analysis.strengths,
          weaknesses: analysis.weaknesses,
          recommendations: analysis.recommendations,
          rawResponse: analysis as any
        }
      });
      });
    } catch {
      const safeMessage = 'Analiz kaydı tamamlanamadı.';
      await prisma.$transaction([
        prisma.cV.update({ where: { id: cvRecord.id }, data: { analysisStatus: 'FAILED', overallScore: 0, errorMessage: safeMessage } }),
        prisma.aIAnalysis.update({ where: { id: attempt.id }, data: { status: 'FAILED', score: 0, errorMessage: safeMessage } })
      ]);
      throw { statusCode: 500, message: 'CV analizi veritabanına kaydedilemedi.' };
    }

    // Return populated CV with relations
    return this.getCvById(cvRecord.id, userId);
  }

  /**
   * Retrieves user's latest analyzed CV with all relationships.
   */
  static async getLatestCvByUserId(userId: string) {
    const cv = await prisma.cV.findFirst({
      where: { userId },
      orderBy: { uploadedAt: 'desc' },
      include: {
        cvSkills: {
          include: { skill: true }
        },
        educations: {
          orderBy: { startDate: 'desc' }
        },
        experiences: {
          orderBy: { startDate: 'desc' }
        },
        projects: {
          orderBy: { createdAt: 'desc' }
        },
        certificates: {
          orderBy: { createdAt: 'desc' }
        },
        aiAnalyses: {
          where: { status: 'COMPLETED' },
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    return cv;
  }

  /**
   * Retrieves CV by ID ensuring user ownership.
   */
  static async getCvById(cvId: string, userId: string) {
    const cv = await prisma.cV.findUnique({
      where: { id: cvId },
      include: {
        cvSkills: {
          include: { skill: true }
        },
        educations: {
          orderBy: { startDate: 'desc' }
        },
        experiences: {
          orderBy: { startDate: 'desc' }
        },
        projects: {
          orderBy: { createdAt: 'desc' }
        },
        certificates: {
          orderBy: { createdAt: 'desc' }
        },
        aiAnalyses: {
          where: { status: 'COMPLETED' },
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    if (!cv) {
      throw { statusCode: 404, message: 'CV bulunamadı.' };
    }

    if (cv.userId !== userId) {
      throw { statusCode: 403, message: 'Bu CV verisine erişim yetkiniz bulunmamaktadır.' };
    }

    return cv;
  }

  /**
   * Explicit re-analysis of an existing CV without re-uploading file.
   */
  static async reanalyzeCv(cvId: string, userId: string) {
    const cv = await this.getCvById(cvId, userId);

    if (!cv.filePath || !fs.existsSync(cv.filePath)) {
      throw { statusCode: 404, message: 'CV dosyası sunucuda bulunamadı. Lütfen tekrar yükleyin.' };
    }

    await prisma.cV.update({ where: { id: cv.id }, data: { analysisStatus: 'PROCESSING', errorMessage: null } });
    const attempt = await prisma.aIAnalysis.create({
      data: { cvId: cv.id, status: 'PROCESSING', provider: VLM_PROVIDER_NAME, score: 0, summary: '' }
    });

    let analysis: CvAnalysisOutput;
    let provider: string;
    let model: string;
    try {
      const extractedText = await PdfService.tryExtractTextFromFile(cv.filePath);
      await prisma.cV.update({ where: { id: cv.id }, data: { rawText: extractedText || null } });
      ({ data: analysis, provider, model } = await AiService.analyzeCvPdf(cv.filePath));
    } catch (error: any) {
      const safeMessage = error?.expose === true && typeof error?.message === 'string'
        ? error.message
        : 'CV yeniden analiz edilemedi. Lütfen daha sonra tekrar deneyin.';
      await prisma.$transaction([
        prisma.cV.update({ where: { id: cv.id }, data: { analysisStatus: 'FAILED', errorMessage: safeMessage } }),
        prisma.aIAnalysis.update({ where: { id: attempt.id }, data: { status: 'FAILED', score: 0, errorMessage: safeMessage } })
      ]);
      throw { statusCode: error?.statusCode || 502, message: safeMessage, expose: true };
    }
    if (!analysis.summary?.trim()) {
      try { analysis.summary = await AiService.generateCvProfessionalSummary(analysis as unknown as Record<string, unknown>); }
      catch (error) { console.warn('[CV_SUMMARY_GENERATION_FAILED]', error instanceof Error ? error.message : error); }
    }

    await prisma.cV.update({ where: { id: cv.id }, data: { analysisStatus: 'SAVING' } });

    // Atomic update
    try {
      await prisma.$transaction(async (tx) => {
      // Clear old extracted items for this CV
      await tx.cVSkill.deleteMany({ where: { cvId: cv.id, source: 'EXTRACTED' } });
      await tx.education.deleteMany({ where: { cvId: cv.id } });
      await tx.experience.deleteMany({ where: { cvId: cv.id } });
      await tx.project.deleteMany({ where: { cvId: cv.id } });
      await tx.certificate.deleteMany({ where: { cvId: cv.id } });

      // Update CV overall score
      await tx.cV.update({
        where: { id: cv.id },
        data: {
          overallScore: analysis.overallScore,
          analysisStatus: 'COMPLETED',
          errorMessage: null
        }
      });

      // Insert new Skills
      const skillCache = await tx.skill.findMany();
      for (const s of uniqueAnalysisSkills(analysis.skills)) {
        const skill = await resolveSkill(tx, skillCache, s);

        await tx.cVSkill.upsert({
          where: { cvId_skillId: { cvId: cv.id, skillId: skill.id } },
          update: {
            level: s.level || 'Belirtilmemiş', source: 'EXTRACTED', evidenceText: s.evidenceText || null,
            section: s.section || null, confidence: s.confidence ?? 1.0
          },
          create: {
            cvId: cv.id, skillId: skill.id, level: s.level || 'Belirtilmemiş', source: 'EXTRACTED',
            evidenceText: s.evidenceText || null, section: s.section || null, confidence: s.confidence ?? 1.0
          }
        });
      }

      await persistExtractedProfileRecords(tx, userId, cv.id, analysis);

      // Complete this attempt only after all extracted CV records were saved.
      await tx.aIAnalysis.update({
        where: { id: attempt.id },
        data: {
          status: 'COMPLETED',
          provider,
          modelName: model,
          version: '1.0',
          score: analysis.overallScore,
          summary: analysis.summary,
          strengths: analysis.strengths,
          weaknesses: analysis.weaknesses,
          recommendations: analysis.recommendations,
          rawResponse: analysis as any
        }
      });
      await tx.aIAnalysis.updateMany({
        where: { cvId: cv.id, status: 'PROCESSING', id: { not: attempt.id }, createdAt: { lt: attempt.createdAt } },
        data: { status: 'SUPERSEDED', score: 0, errorMessage: 'Bu deneme tamamlanmadan daha yeni bir analiz başlatıldı.' }
      });
      });
    } catch {
      const safeMessage = 'Yeniden analiz veritabanına kaydedilemedi.';
      await prisma.$transaction([
        prisma.cV.update({ where: { id: cv.id }, data: { analysisStatus: 'FAILED', errorMessage: safeMessage } }),
        prisma.aIAnalysis.update({ where: { id: attempt.id }, data: { status: 'FAILED', score: 0, errorMessage: safeMessage } })
      ]);
      throw { statusCode: 500, message: 'CV analiz sonucu kaydedilemedi.' };
    }

    return this.getCvById(cv.id, userId);
  }

  static async generateLatestCvSummary(userId: string) {
    const cv = await prisma.cV.findFirst({ where: { userId, analysisStatus: 'COMPLETED' }, orderBy: { uploadedAt: 'desc' }, include: { aiAnalyses: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1 } } });
    const analysis = cv?.aiAnalyses?.[0];
    if (!cv || !analysis) throw { statusCode: 404, message: 'Tamamlanmış CV analizi bulunamadı.' };
    const summary = await AiService.generateCvProfessionalSummary((analysis.rawResponse || {}) as Record<string, unknown>);
    await prisma.$transaction([
      prisma.aIAnalysis.update({ where: { id: analysis.id }, data: { summary } }),
      prisma.profile.update({ where: { userId }, data: { bio: summary } })
    ]);
    return { summary, cvId: cv.id, analysisId: analysis.id };
  }

  /**
   * Retrieves all CVs of a specific user.
   */
  static async getCvByUserId(userId: string) {
    return prisma.cV.findMany({
      where: { userId },
      orderBy: { uploadedAt: 'desc' },
      include: {
        cvSkills: { include: { skill: true } },
        aiAnalyses: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });
  }

  static async deleteFailedCv(userId: string, cvId: string) {
    const cv = await prisma.cV.findFirst({ where: { id: cvId, userId }, select: { id: true, filePath: true, analysisStatus: true } });
    if (!cv) throw { statusCode: 404, message: 'CV kaydı bulunamadı.' };
    if (cv.analysisStatus !== 'FAILED') throw { statusCode: 409, message: 'Yalnızca başarısız CV analizleri temizlenebilir.' };
    await prisma.cV.delete({ where: { id: cv.id } });
    if (cv.filePath && fs.existsSync(cv.filePath)) {
      try { fs.unlinkSync(cv.filePath); }
      catch (error) { console.warn('[FAILED_CV_FILE_CLEANUP]', { cvId: cv.id, message: (error as Error)?.message || 'Dosya silinemedi.' }); }
    }
    return { message: 'Başarısız CV kaydı temizlendi.' };
  }

  /**
   * Retrieves AI analysis record for a CV ensuring user ownership.
   */
  static async getCvAnalysis(cvId: string, userId: string) {
    const cv = await prisma.cV.findUnique({
      where: { id: cvId },
      include: {
        cvSkills: { include: { skill: true } },
        educations: true,
        experiences: true,
        projects: true,
        certificates: true,
        aiAnalyses: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });

    if (!cv) {
      throw { statusCode: 404, message: 'CV bulunamadı.' };
    }

    if (cv.userId !== userId) {
      throw { statusCode: 403, message: 'Bu CV analizine erişim yetkiniz bulunmamaktadır.' };
    }

    if (!cv.aiAnalyses?.some((analysis) => analysis.status === 'COMPLETED')) {
      throw { statusCode: 404, message: 'Bu CV için henüz tamamlanmış bir AI analizi bulunmuyor.' };
    }

    const completedAnalysis = cv.aiAnalyses.find((analysis) => analysis.status === 'COMPLETED')!;

    return {
      cv,
      analysis: completedAnalysis
    };
  }
}
