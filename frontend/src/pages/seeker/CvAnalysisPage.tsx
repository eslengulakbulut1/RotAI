import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { skillCategoryLabels, skillLevelLabels, enumLabel } from '../../services/mappers';
import { Button } from '../../components/common/Button';
import {
  FileSearch,
  UploadCloud,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  BrainCircuit,
  RefreshCw,
  ExternalLink,
  Info,
  Quote,
  UserRound,
  MapPin,
  Mail,
  Phone,
  Link2,
  Code2,
  Globe,
  ListChecks
} from 'lucide-react';

const sanitizeCvLocation = (location?: string | null) => {
  if (!location?.trim()) return 'Belirtilmedi';
  const clean = location.split(/[|,/]/).map(part => part.trim()).filter(part =>
    part && !/(linkedin|github|gitlab|https?:|http|www\.|@)/i.test(part)
  );
  return clean.join(', ') || 'Belirtilmedi';
};

const safeExternalUrl = (value?: string | null) => {
  if (!value?.trim()) return undefined;
  const normalized = /^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`;
  try {
    const url = new URL(normalized);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
};

const getLanguageProgress = (proficiency?: string | null): { percent: number; barColor: string } | null => {
  if (!proficiency?.trim()) return null;
  const text = proficiency.toUpperCase();

  // CEFR seviyeleri (aralık varsa ortalamasını alır, ör. A2-B1 -> 45%)
  const levelMap: Record<string, number> = {
    A1: 18,
    A2: 35,
    B1: 55,
    B2: 72,
    C1: 88,
    C2: 100
  };
  const matches = text.match(/[ABC][12]/g);
  let percent = 0;

  if (matches && matches.length > 0) {
    const sum = matches.reduce((acc, code) => acc + (levelMap[code] || 50), 0);
    percent = Math.round(sum / matches.length);
  } else if (/ANA DİL|ANA DIL|NATIVE|MOTHER TONGUE/.test(text)) {
    percent = 100;
  } else if (/İLERİ|ILERI|ADVANCED|FLUENT|PROFICIENT|PROFESSIONAL/.test(text)) {
    percent = 85;
  } else if (/ORTA[- ]ÜST|UPPER[- ]INTERMEDIATE/.test(text)) {
    percent = 70;
  } else if (/ORTA|INTERMEDIATE/.test(text)) {
    percent = 55;
  } else if (/BAŞLANGIÇ|BASLANGIC|BASIC|ELEMENTARY|BEGINNER/.test(text)) {
    percent = 25;
  } else {
    return null;
  }

  const barColor =
    percent >= 80 ? 'bg-emerald-500' : percent >= 50 ? 'bg-brand-600' : 'bg-amber-500';
  return { percent, barColor };
};

const SourceDetail: React.FC<{ text?: string }> = ({ text }) =>
  text ? (
    <details className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-500">
      <summary className="cursor-pointer font-semibold text-slate-600">Kaynakta görülen ifade</summary>
      <p className="mt-2 italic leading-relaxed">“{text}”</p>
    </details>
  ) : null;

const ResultSection: React.FC<{ id: string; title: string; count: number; children: React.ReactNode }> = ({
  id,
  title,
  count,
  children
}) => (
  <details
    id={id}
    open
    className="group flex scroll-mt-20 flex-col rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm"
  >
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-base font-bold text-slate-900">
      <span>{title}</span>
      <span className="flex items-center gap-3">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{count}</span>
        <span className="text-slate-400 transition-transform group-open:rotate-180">⌄</span>
      </span>
    </summary>
    <div className="cv-result-scroll mt-5 max-h-[420px] space-y-3 overflow-y-auto pr-2">
      {children}
    </div>
  </details>
);

export const CvAnalysisPage: React.FC = () => {
  const { cvAnalysis, uploadRealCv, reanalyzeCv, isLoadingCv, cvError, cvStage } = useData();
  useAuth();
  const [dragActive, setDragActive] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFileName(file.name);
      await uploadRealCv(file);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setSelectedFileName(file.name);
      await uploadRealCv(file);
    }
  };

  const handleReanalyze = async () => {
    await reanalyzeCv();
  };

  const hasAnalysis = Boolean(cvAnalysis?.isAnalyzed);
  const stageText: Record<string, string> = {
    uploading: 'CV dosyası yükleniyor…',
    extracting: 'PDF hazırlanıyor…',
    analyzing: 'CV Qwen2.5-VL-7B ile görsel ve metinsel olarak analiz ediliyor…',
    saving: 'Doğrulanan analiz kaydediliyor…'
  };

  const scoreDimensions = cvAnalysis.scoreBreakdown
    ? [
        { key: 'sectionCompleteness', label: 'Bölüm bütünlüğü', weight: '%25', value: cvAnalysis.scoreBreakdown.sectionCompleteness },
        { key: 'detailClarity', label: 'Açıklık', weight: '%20', value: cvAnalysis.scoreBreakdown.detailClarity },
        { key: 'evidenceSupport', label: 'Kanıt', weight: '%20', value: cvAnalysis.scoreBreakdown.evidenceSupport },
        { key: 'achievementClarity', label: 'Başarı anlatımı', weight: '%20', value: cvAnalysis.scoreBreakdown.achievementClarity },
        { key: 'organization', label: 'Düzen', weight: '%15', value: cvAnalysis.scoreBreakdown.organization }
      ]
    : [];

  const personalInfo = cvAnalysis.personalInfo || {};
  const fullName = [personalInfo.firstName, personalInfo.lastName].map(value => value?.trim()).filter(Boolean).join(' ') || 'Belirtilmedi';
  const githubValue = personalInfo.github || (/github\.com/i.test(personalInfo.website || '') ? personalInfo.website : null);
  const contactItems = [
    { label: 'Ad-Soyad', value: fullName, icon: UserRound },
    { label: 'Konum', value: sanitizeCvLocation(personalInfo.location), icon: MapPin },
    { label: 'E-posta', value: personalInfo.email?.trim() || 'Belirtilmedi', href: personalInfo.email?.trim() ? `mailto:${personalInfo.email.trim()}` : undefined, icon: Mail },
    { label: 'Telefon', value: personalInfo.phone?.trim() || 'Belirtilmedi', href: personalInfo.phone?.trim() ? `tel:${personalInfo.phone.trim()}` : undefined, icon: Phone },
    { label: 'LinkedIn', value: personalInfo.linkedIn?.trim() || 'Belirtilmedi', href: safeExternalUrl(personalInfo.linkedIn), icon: Link2 },
    { label: 'GitHub', value: githubValue?.trim() || 'Belirtilmedi', href: safeExternalUrl(githubValue), icon: Code2 },
    ...(!githubValue && personalInfo.website?.trim()
      ? [{ label: 'Web sitesi', value: personalInfo.website.trim(), href: safeExternalUrl(personalInfo.website), icon: Globe }]
      : [])
  ].filter(item => item.value && item.value !== 'Belirtilmedi');

  const missingContactItems = [
    ...(!fullName || fullName === 'Belirtilmedi' ? ['Ad-Soyad'] : []),
    ...(!personalInfo.location?.trim() ? ['Konum'] : []),
    ...(!personalInfo.email?.trim() ? ['E-posta'] : []),
    ...(!personalInfo.phone?.trim() ? ['Telefon'] : []),
    ...(!personalInfo.linkedIn?.trim() ? ['LinkedIn'] : []),
    ...(!githubValue?.trim() ? ['GitHub'] : []),
    ...(!githubValue && !personalInfo.website?.trim() ? ['Web sitesi'] : [])
  ];

  const educations = cvAnalysis.educations || [];
  const experiences = cvAnalysis.experiences || [];
  const projects = cvAnalysis.projects || [];
  const certificates = cvAnalysis.certificates || [];
  const languages = cvAnalysis.languages || [];
  const extraSections = (cvAnalysis.extraSections || []).filter(section => section.items.length > 0);
  const skillsCount = cvAnalysis.detailedSkills?.length || cvAnalysis.detectedSkills.length;
  const hasSkills = Boolean(skillsCount);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Yapay Zekâ Destekli CV Analizi
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900">CV analiz raporu</h1>
          <p className="text-slate-500 text-sm mt-1">
            CV’nizi yükleyin; deneyim, eğitim ve becerilerinizi tek raporda görün.
          </p>
        </div>

        {hasAnalysis && (
          <Button
            variant="outline"
            onClick={handleReanalyze}
            disabled={isLoadingCv}
            className="flex items-center gap-2 border-brand-200 text-brand-700 hover:bg-brand-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingCv ? 'animate-spin' : ''}`} />
            Yeniden Analiz Et
          </Button>
        )}
      </div>

      {/* ERROR BANNER */}
      {cvError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-rose-800 flex items-start gap-3 shadow-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-sm">Analiz Sırasında Bir Sorun Oluştu</h4>
            <p className="text-xs text-rose-700 leading-relaxed">{cvError}</p>
            <button
              type="button"
              onClick={() => void reanalyzeCv()}
              disabled={isLoadingCv}
              className="mt-2 text-xs font-semibold underline disabled:opacity-50"
            >
              {isLoadingCv ? 'Yeniden deneniyor…' : 'Yeniden dene'}
            </button>
          </div>
        </div>
      )}

      {!cvError && !isLoadingCv && ['uploading', 'extracting', 'analyzing', 'saving'].includes(cvStage) && (
        <div role="status" className="bg-sky-50 border border-sky-200 rounded-2xl p-4 text-sm text-sky-800">
          {stageText[cvStage] || 'CV analizi sürüyor…'} Tamamlanmış sonuç gelene kadar rapor gösterilmez.
        </div>
      )}

      {/* 1. CV UPLOAD AREA */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm space-y-4">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <UploadCloud className="w-5 h-5 text-brand-600" /> Gerçek CV Yükleme (PDF)
        </h3>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
            dragActive ? 'border-brand-600 bg-brand-50/50' : 'border-slate-300 hover:border-brand-400 bg-slate-50/50'
          }`}
        >
          {isLoadingCv ? (
            <div className="py-8 space-y-3">
              <RefreshCw className="w-10 h-10 text-brand-600 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-900">
                {selectedFileName
                  ? `"${selectedFileName}" — ${stageText[cvStage] || 'CV analizi hazırlanıyor…'}`
                  : stageText[cvStage] || 'CV analizi yapılıyor…'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Yükleme, PDF hazırlığı, Qwen2.5-VL-7B görsel/metinsel çıkarımı ve güvenli kayıt aşamaları ayrı ayrı yürütülüyor.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-14 h-14 bg-brand-100 text-brand-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                <FileSearch className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Gerçek CV dosyanızı (PDF) buraya sürükleyin veya dosya seçin
                </p>
                <p className="text-xs text-slate-500 mt-1">PDF formatı · En fazla 10 MB</p>
              </div>
              <label className="inline-block cursor-pointer">
                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition-colors shadow-sm">
                  <UploadCloud className="w-4 h-4" /> PDF Dosyası Seç
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                  disabled={isLoadingCv}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* 2. CV ANALİZ SONUCU RAPORU */}
      {!hasAnalysis ? (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm text-center py-12 space-y-3">
          <div className="w-14 h-14 bg-brand-50 text-brand-600 rounded-2xl flex items-center justify-center mx-auto">
            <FileSearch className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Henüz Gerçek CV Analiziniz Bulunmuyor</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Yukarıdaki sürükle-bırak alanından PDF formatındaki özgeçmişinizi yükleyerek yetenek, eğitim, iş deneyimi ve proje çıkarımlarını hemen başlatabilirsiniz.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Score Box */}
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-3xl p-8 shadow-md flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-brand-300 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> Gerçek AI Analiz Raporu
              </div>
              <h2 className="text-2xl font-extrabold">Genel CV Değerlendirmesi</h2>
              <p className="text-xs text-slate-300 max-w-lg">
                Dosya: <strong className="text-white">{cvAnalysis.fileName}</strong> • Analiz Zamanı: {cvAnalysis.lastAnalyzedAt}
              </p>
              <p className="text-[11px] text-slate-400">
                Puan, yalnızca CV içeriğinin düzen ve sunum kalitesini değerlendirir; adayın yetkinliğini veya işe alınma olasılığını ölçmez.
              </p>
              {cvAnalysis.summary && (
                <p className="text-xs text-slate-300 leading-relaxed bg-slate-800/60 p-3 rounded-xl border border-slate-700/60 mt-2">
                  {cvAnalysis.summary}
                </p>
              )}
            </div>

            <div className="bg-slate-800/90 border border-slate-700 p-5 rounded-2xl flex items-center gap-5 shrink-0">
              <div className="relative w-24 h-24 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-700"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-brand-400"
                    strokeDasharray={`${cvAnalysis.score}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-2xl font-extrabold text-white">{cvAnalysis.score}</span>
                  <span className="text-[9px] text-slate-400 uppercase">/ 100 Puan</span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-emerald-400">CV Doluluk & Kalite</p>
                <p className="text-xs text-slate-300">{cvAnalysis.detectedSkillsCount} Yetenek Çıkarıldı</p>
                <p className="text-[10px] text-slate-400">Model: {cvAnalysis.provider || 'Qwen2.5-VL-7B (Custom QLoRA)'}</p>
              </div>
            </div>
          </div>

          {/* 5 Boyutlu XAI Puan + Gerekçe + Güçlü/Geliştirilebilir Yönler */}
          {(scoreDimensions.length > 0 || cvAnalysis.scoreRationale || cvAnalysis.strengths?.length > 0 || (cvAnalysis.weaknesses?.length ?? 0) > 0) && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              {scoreDimensions.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">5 Boyutlu XAI CV Kalite Kırılımı</h3>
                    <span className="text-[11px] text-slate-500">Ağırlıklı sunum kalitesi ölçütleri</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {scoreDimensions.map((dim) => (
                      <div key={dim.key} className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-medium text-slate-600">{dim.label}</p>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700">{dim.weight}</span>
                        </div>
                        <p className="text-base font-extrabold text-slate-900">
                          {dim.value}<span className="text-xs font-normal text-slate-400">/100</span>
                        </p>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              dim.value >= 75 ? 'bg-emerald-500' : dim.value >= 50 ? 'bg-brand-600' : 'bg-amber-500'
                            }`}
                            style={{ width: `${Math.max(0, Math.min(100, dim.value))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {cvAnalysis.scoreRationale && (
                <div className="rounded-xl bg-slate-50/80 border border-slate-100 p-4">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">CV Kalite Puanının Gerekçesi</h4>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{cvAnalysis.scoreRationale}</p>
                </div>
              )}

              {(cvAnalysis.strengths?.length > 0 || (cvAnalysis.weaknesses?.length ?? 0) > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  {cvAnalysis.strengths?.length > 0 && (
                    <div className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-4">
                      <h4 className="text-xs font-bold text-emerald-900">Güçlü Yönler (Kanıta Dayalı)</h4>
                      <ul className="list-disc pl-5 mt-1.5 space-y-1 text-xs text-emerald-900/80">
                        {cvAnalysis.strengths.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                  {!!cvAnalysis.weaknesses?.length && (
                    <div className="rounded-xl bg-amber-50/60 border border-amber-100 p-4">
                      <h4 className="text-xs font-bold text-amber-900">CV Sunumunda Geliştirilebilecek Noktalar</h4>
                      <ul className="list-disc pl-5 mt-1.5 space-y-1 text-xs text-amber-900/80">
                        {cvAnalysis.weaknesses.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Section Navigation */}
          <nav
            aria-label="CV raporu bölümleri"
            className="sticky top-2 z-10 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur"
          >
            {[
              ['contact', 'İletişim', contactItems.length],
              ['education', 'Eğitim', educations.length],
              ['languages', 'Yabancı Diller', languages.length],
              ['other', 'Başarılar / Diğer', extraSections.length],
              ['experience', 'Deneyim', experiences.length],
              ['projects', 'Projeler', projects.length],
              ['certificates', 'Sertifikalar', certificates.length],
              ['skills', 'Beceriler', skillsCount]
            ]
              .filter(([, , count]) => Number(count) > 0)
              .map(([id, label, count]) => (
                <a
                  key={String(id)}
                  href={`#${id}`}
                  className="shrink-0 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                >
                  {label} <span className="text-slate-400">{count}</span>
                </a>
              ))}
          </nav>

          {/* 1. GRUP: Sol: İletişim + Başarılar | Sağ: Eğitim + Yabancı Diller */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Sol sütun */}
            <div className="space-y-6">
              <section id="contact" className="scroll-mt-20 flex flex-col rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
                <h3 className="mb-4 font-bold text-base text-slate-900">İletişim bilgileri</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {contactItems.map(({ label, value, href, icon: Icon }) => (
                    <div key={label} className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                      <span className="rounded-lg bg-white p-2 text-blue-700 shadow-sm"><Icon size={16} /></span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-500">{label}</p>
                        {href ? (
                          <a
                            href={href}
                            target={href.startsWith('http') ? '_blank' : undefined}
                            rel={href.startsWith('http') ? 'noreferrer' : undefined}
                            className="mt-0.5 block break-all text-sm font-medium text-blue-800 underline-offset-2 hover:underline"
                          >
                            {value}
                          </a>
                        ) : (
                          <p className="mt-0.5 break-words text-sm font-medium text-slate-800">{value}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {missingContactItems.length > 0 && (
                  <p className="mt-4 text-xs text-slate-500">
                    CV’de bulunmayan iletişim alanları: {missingContactItems.join(', ')}.
                  </p>
                )}
              </section>

              {extraSections.map((section, index) => (
                <article
                  key={`${section.title}-${index}`}
                  id={index === 0 ? 'other' : undefined}
                  className="scroll-mt-20 flex flex-col rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm"
                >
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-3">
                    <ListChecks className="h-5 w-5 text-brand-600" />
                    {section.title}
                  </h3>
                  <ul className="space-y-2 text-sm text-slate-700">
                    {section.items.map((item, itemIndex) => (
                      <li
                        key={`${itemIndex}-${item}`}
                        className="flex items-start gap-2.5 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs font-medium text-slate-800"
                      >
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            {/* Sağ sütun */}
            <div className="space-y-6">
              {educations.length > 0 && (
                <ResultSection id="education" title="CV'den Çıkarılan Eğitim" count={educations.length}>
                  {educations.map((edu, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">{edu.school}</h4>
                        <span className="text-[11px] font-semibold text-brand-600 px-2 py-0.5 rounded-full bg-brand-50 shrink-0">
                          {edu.degree}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{edu.department}</p>
                      {edu.period && <p className="text-xs text-slate-400 mt-0.5">{edu.period}</p>}
                      <SourceDetail text={edu.sourceSnippet} />
                    </div>
                  ))}
                </ResultSection>
              )}

              {languages.length > 0 && (
                <ResultSection id="languages" title="Yabancı diller" count={languages.length}>
                  {languages.map((language, index) => {
                    const progress = getLanguageProgress(language.proficiency);
                    return (
                      <div key={language.name + index} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-600 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-slate-900 text-sm">{language.name}</strong>
                          {language.proficiency && (
                            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                              {language.proficiency}
                            </span>
                          )}
                        </div>
                        {progress && (
                          <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${progress.barColor}`}
                              style={{ width: `${progress.percent}%` }}
                            />
                          </div>
                        )}
                        <SourceDetail text={language.sourceSnippet} />
                      </div>
                    );
                  })}
                </ResultSection>
              )}
            </div>
          </div>

          {/* 2. GRUP: Uzun kartlar yan yana (İş Deneyimi | Projeler) */}
          {(experiences.length > 0 || projects.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {experiences.length > 0 && (
                <ResultSection id="experience" title="CV'den Çıkarılan İş Deneyimi" count={experiences.length}>
                  {experiences.map((exp, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">{exp.company}</h4>
                        {exp.isCurrent && (
                          <span className="text-[10px] font-bold text-emerald-700 px-2 py-0.5 rounded-full bg-emerald-50 shrink-0">
                            Devam Ediyor
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-brand-600">
                        {exp.position} {exp.period && '• ' + exp.period}
                        {exp.durationMonths != null ? ' · ' + exp.durationMonths + ' ay' : ''}
                      </p>
                      <p className="text-xs text-slate-600 pt-1 leading-relaxed">{exp.description}</p>
                      <SourceDetail text={exp.sourceSnippet} />
                    </div>
                  ))}
                </ResultSection>
              )}

              {projects.length > 0 && (
                <ResultSection id="projects" title="CV'den Çıkarılan Projeler" count={projects.length}>
                  {projects.map((proj, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">{proj.title}</h4>
                        {proj.link && (
                          <a
                            href={proj.link.startsWith('http') ? proj.link : `https://${proj.link}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand-600 hover:text-brand-700 text-xs flex items-center gap-1 font-semibold shrink-0"
                          >
                            Proje Linki <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {proj.description && (
                        <p className="text-xs text-slate-600 leading-relaxed">{proj.description}</p>
                      )}
                      {proj.technologies && proj.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {proj.technologies.map((tech, tIdx) => (
                            <span key={tIdx} className="px-2 py-0.5 rounded-lg bg-slate-200/80 text-slate-700 text-[10px] font-semibold">
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                      <SourceDetail text={proj.sourceSnippet} />
                    </div>
                  ))}
                </ResultSection>
              )}
            </div>
          )}

          {/* 3. GRUP: Uzun kartlar yan yana (Sertifikalar | Beceriler) */}
          {(certificates.length > 0 || hasSkills) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {certificates.length > 0 && (
                <ResultSection id="certificates" title="Sertifikalar & Eğitim Programları" count={certificates.length}>
                  {certificates.map((cert, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                      <h4 className="font-bold text-slate-900 text-sm">{cert.name}</h4>
                      {cert.issuer && (
                        <p className="text-xs font-semibold text-brand-600">
                          {cert.issuer} {cert.period && `• ${cert.period}`}
                        </p>
                      )}
                      <SourceDetail text={cert.sourceSnippet} />
                    </div>
                  ))}
                </ResultSection>
              )}

              {hasSkills && (
                <ResultSection id="skills" title="CV'den Tespit Edilen Beceriler" count={skillsCount}>
                  {cvAnalysis.detailedSkills && cvAnalysis.detailedSkills.length > 0 ? (
                    cvAnalysis.detailedSkills.map((skill, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-slate-50/80 rounded-2xl border border-slate-100 flex flex-col gap-1.5 transition-all hover:bg-slate-50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            {skill.name}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">
                              {enumLabel(skillCategoryLabels, skill.category, skill.category || 'Belirtilmedi')}
                            </span>
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              {enumLabel(skillLevelLabels, skill.level, skill.level || 'Belirtilmedi')}
                            </span>
                          </div>
                        </div>

                        {skill.evidenceText && (
                          <p className="text-[11px] text-slate-500 italic bg-white p-2 rounded-xl border border-slate-200/60 flex items-start gap-1.5">
                            <Quote className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                            <span>"{skill.evidenceText}"</span>
                          </p>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {cvAnalysis.detectedSkills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 font-semibold text-xs border border-emerald-200 flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </ResultSection>
              )}
            </div>
          )}

          {/* AI Suggestions Box */}
          {cvAnalysis.aiSuggestions && cvAnalysis.aiSuggestions.length > 0 && (
            <div className="bg-gradient-to-r from-brand-50 via-sky-50 to-indigo-50 border border-brand-200/80 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-brand-600" />
                <h3 className="text-base font-bold text-slate-900">AI Kariyer Gelişim ve CV İyileştirme Önerileri</h3>
              </div>
              <ul className="space-y-2.5">
                {cvAnalysis.aiSuggestions.map((sug, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed bg-white/80 p-3 rounded-xl border border-brand-100">
                    <Sparkles className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                    <span>{sug}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* EN ALT: Tam Genişlikte İlan Eşleştirme CTA */}
          <div className="rounded-3xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-brand-50/80 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-indigo-600 shrink-0" />
                İlana Özel Eksik Beceri ve Uyum Analizi
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed flex items-start gap-2">
                <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <span>
                  Temel CV analizinde yalnızca özgeçmişinizde yer alan gerçek yetkinlikler listelenir. İlana özel eksik beceriler ve uyum skoru, ilgilendiğiniz bir ilanı incelediğinizde gereksinimlerle eşleştirilerek hesaplanır.
                </span>
              </p>
            </div>
            <Link to="/seeker/match-analysis" className="shrink-0">
              <Button variant="primary" className="w-full md:w-auto text-xs px-6 py-3 flex items-center justify-center gap-2">
                İş İlanlarını İncele & Eşleştirme Yap
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};