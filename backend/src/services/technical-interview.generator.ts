import { z } from 'zod';
import { NGROK_SKIP_BROWSER_WARNING_HEADER } from '../utils/ngrok.utils';

export const technicalQuestionSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(value => String(value).trim()).pipe(z.string().min(1).max(80)),
  category: z.enum(['CV_PROJECT_DEEP_DIVE', 'CORE_SOFTWARE_ENGINEERING']),
  topic: z.string().trim().min(1).max(120),
  difficulty: z.enum(['Hard', 'Medium-Hard', 'Medium', 'Easy']),
  question: z.string().trim().min(10).max(1600),
  expected_key_points: z.array(z.string().trim().min(1).max(300)).min(1).max(6)
});

export const technicalInterviewOutputSchema = z.object({ questions: z.array(technicalQuestionSchema).length(5) }).superRefine((value, context) => {
  if (value.questions.filter(question => question.category === 'CV_PROJECT_DEEP_DIVE').length !== 2 || value.questions.filter(question => question.category === 'CORE_SOFTWARE_ENGINEERING').length !== 3) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Mülakat 2 proje ve 3 çekirdek mühendislik sorusu içermelidir.' });
  }
  if (new Set(value.questions.map(question => question.id)).size !== 5) context.addIssue({ code: z.ZodIssueCode.custom, message: 'Mülakat soru kimlikleri benzersiz olmalıdır.' });
});

export type TechnicalQuestion = z.infer<typeof technicalQuestionSchema>;
export type TechnicalInterviewJobContext = {
  requiredSkills?: string[];
  matchedSkills?: string[];
  missingSkills?: string[];
};
type CvInput = { summary?: string; skills?: Array<{ name: string; level?: string; evidenceText?: string }>; projects?: Array<{ title?: string; description?: string; technologies?: string[] }> };

const pointSets = {
  projectArchitecture: ['Darboğazı ölçülebilir metrik ve profil çıkarımıyla tanımlama', 'Mimari değişikliği ölçeklenebilirlik ve hata toleransı açısından gerekçelendirme', 'Önce/sonra sonuçlarını yük veya gecikme verisiyle doğrulama'],
  projectTradeoff: ['Teknoloji seçimini gereksinim ve kısıtlarla ilişkilendirme', 'En az bir alternatifi maliyet, karmaşıklık ve ekip yetkinliğiyle karşılaştırma', 'Seçimin sınırlarını ve geri dönüş planını açıklama'],
  concurrency: ['Paylaşılan durumdaki yarış koşulunu ve invariantı belirleme', 'Idempotency/lock/atomic operation gibi uygun kontrolü seçme', 'Yük altında test ve gözlemlenebilirlik planı kurma'],
  database: ['Sorgu planı ve gerçek kardinaliteyi analiz etme', 'Bileşik indeks ve yazma maliyeti ödünleşimini açıklama', 'Transaction isolation ve tekrar deneme/idempotency davranışını ele alma'],
  distributed: ['Cache tutarlılığı, TTL ve invalidation stratejisini tanımlama', 'Kısmi arıza, stale read ve cache miss senaryolarını yönetme', 'Fallback, metrik ve yük testiyle güvenilirliği doğrulama']
};

export function generateTechnicalFallback(cv: CvInput, jobTitle: string, jobDescription: string, jobContext?: TechnicalInterviewJobContext): TechnicalQuestion[] {
  const projects = cv.projects || [];
  const projectA = projects[0];
  const projectB = projects[1] || projects[0];
  const projectNameA = projectA?.title?.trim() || 'CV’nizdeki en kapsamlı proje';
  const projectNameB = projectB?.title?.trim() || 'CV’nizdeki ikinci önemli proje';
  const techA = projectA?.technologies?.slice(0, 4).join(', ') || (cv.skills || []).slice(0, 4).map(skill => skill.name).join(', ') || 'kullandığınız teknolojiler';
  const techB = projectB?.technologies?.slice(0, 4).join(', ') || (cv.skills || []).slice(2, 6).map(skill => skill.name).join(', ') || 'seçtiğiniz teknoloji yığını';
  const requiredList = (jobContext?.requiredSkills || []).filter(Boolean);
  const missingList = (jobContext?.missingSkills || []).filter(Boolean);
  const jobStackHint = requiredList.length ? ` İlanda aranan ${requiredList.slice(0, 4).join(', ')} yığınıyla` : '';
  const missingHint = missingList.length ? ` İlanda kritik görülen ${missingList.slice(0, 3).join(', ')} gereksinimlerini bu senaryoda nasıl karşılardınız?` : '';
  const roleContext = `${jobTitle}${jobDescription ? ` rolü (${jobDescription.slice(0, 100).replace(/\s+/g, ' ')})` : ''}`;
  return [
    { id: 'project-architecture', category: 'CV_PROJECT_DEEP_DIVE', topic: projectNameA, difficulty: 'Hard', question: `CV'nizdeki “${projectNameA}” projesinde ${techA} kullanımıyla ortaya çıkabilecek en kritik mimari darboğazı nasıl tespit edip çözerdiniz?${jobStackHint} ${roleContext} bağlamında trafik ve veri hacmi 10 katına çıktığında hangi tasarımı değiştirir, başarınızı hangi metriklerle kanıtlardınız?`, expected_key_points: pointSets.projectArchitecture },
    { id: 'project-tradeoffs', category: 'CV_PROJECT_DEEP_DIVE', topic: projectNameB, difficulty: 'Hard', question: `“${projectNameB}” projesinde ${techB} seçimlerinizi yeniden değerlendirdiğinizi varsayın. Hangi gereksinim ve ödünleşimler kararınızı belirledi; hangi alternatifi neden elemiştiniz ve${jobStackHint || ' yeni üretim kısıtlarında'} mimariyi nasıl güncellerdiniz?`, expected_key_points: pointSets.projectTradeoff },
    { id: 'core-concurrency', category: 'CORE_SOFTWARE_ENGINEERING', topic: missingList[0] ? `${missingList[0]} ve eşzamanlılık` : 'Concurrency ve yarış koşulları', difficulty: 'Medium-Hard', question: `Aynı sipariş üzerinde birden fazla worker eşzamanlı çalışıyor ve ödeme yalnızca bir kez alınmalı. Yarış koşullarını, tekrar teslim edilen mesajları ve worker çökmesini kapsayan güvenli bir tasarımı nasıl kurarsınız?${missingHint}`, expected_key_points: pointSets.concurrency },
    { id: 'core-database', category: 'CORE_SOFTWARE_ENGINEERING', topic: missingList[1] ? `${missingList[1]} ve veritabanı tasarımı` : 'Veritabanı indeksleme ve transaction', difficulty: 'Medium-Hard', question: `Üretimde çok kullanılan bir sorgu yavaşlıyor; ekleyeceğiniz bileşik indeks yazma performansını etkileyebilir ve aynı anda stok güncellemeleri kayıp güncelleme riski taşıyor. Sorguyu ve transaction sınırlarını nasıl analiz edip düzeltirsiniz?${requiredList.length ? ` (${requiredList.slice(0, 3).join(', ')} ekosisteminde açıklayın.)` : ''}`, expected_key_points: pointSets.database },
    { id: 'core-distributed', category: 'CORE_SOFTWARE_ENGINEERING', topic: missingList[2] ? `${missingList[2]} ve dağıtık mimari` : 'Dağıtık sistemler ve cache tutarlılığı', difficulty: 'Medium-Hard', question: `Birden fazla bölgede çalışan serviste ürün verisi cache’leniyor; yazma sonrası bazı kullanıcılar eski değer görürken cache kümesinin bir bölümü zaman zaman erişilemez oluyor. Tutarlılık, invalidation ve arıza anındaki davranışı nasıl tasarlarsınız?`, expected_key_points: pointSets.distributed }
  ] as TechnicalQuestion[];
}

export async function generateTechnicalQuestions(cv: CvInput, jobTitle: string, jobDescription: string, jobContext?: TechnicalInterviewJobContext) {
  const colabUrl = (process.env.COLAB_API_URL || process.env.CUSTOM_VLM_URL || '').trim();
  if (colabUrl) {
    const parsedTimeout = Number(process.env.CUSTOM_VLM_TIMEOUT_MS);
    const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 180_000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const payload: Record<string, unknown> = {
        cv_json: cv,
        job_title: jobTitle,
        job_description: jobDescription,
        language: 'tr'
      };
      if (jobContext) {
        if (Array.isArray(jobContext.requiredSkills)) payload.requiredSkills = jobContext.requiredSkills;
        if (Array.isArray(jobContext.matchedSkills)) payload.matchedSkills = jobContext.matchedSkills;
        if (Array.isArray(jobContext.missingSkills)) payload.missingSkills = jobContext.missingSkills;
      }
      const response = await fetch(`${colabUrl.replace(/\/+$/, '')}/generate-interview`, {
        method: 'POST', headers: { ...NGROK_SKIP_BROWSER_WARNING_HEADER, 'Content-Type': 'application/json', Accept: 'application/json' }, signal: controller.signal,
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`Colab HTTP ${response.status}`);
      const body: any = await response.json();
      const parsed = technicalInterviewOutputSchema.safeParse(body?.data ?? body);
      if (!parsed.success) throw new Error('Colab yanıtı beklenen 5 soruluk şemaya uymuyor.');
      return { questions: parsed.data.questions, provider: 'Colab', model: typeof body?.model === 'string' && body.model.trim() ? body.model.trim() : 'generate-interview' };
    } catch (error: any) {
      console.warn('[TECHNICAL_INTERVIEW_COLAB_UNAVAILABLE]', error?.name === 'AbortError' ? 'timeout' : error?.message || 'unavailable');
    } finally { clearTimeout(timeout); }
  }
  return { questions: generateTechnicalFallback(cv, jobTitle, jobDescription, jobContext), provider: 'Local technical templates', model: 'technical-interview-v1' };
}
