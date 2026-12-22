import React from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import type { GeneratedCVContent } from '../../types/tailoredCv';

const Section: React.FC<{ title: string; children: React.ReactNode; order?: number; hidden?: boolean }> = ({ title, children, order, hidden }) => (
  <section style={{ order }} className={`break-inside-avoid border-t border-slate-200 pt-4 first:border-0 first:pt-0 ${hidden ? 'hidden' : ''}`}>
    <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{title}</h3>
    {children}
  </section>
);

const skillLevelLabels: Record<string, string> = { Beginner: 'Başlangıç', Intermediate: 'Orta', Expert: 'İleri' };

export const CVPreview: React.FC<{ content: GeneratedCVContent; title: string }> = ({ content, title }) => {
  const defaultSectionOrder: NonNullable<GeneratedCVContent['sectionOrder']> = ['summary', 'skills', 'experiences', 'education', 'projects', 'certificates', 'languages'];
  const sectionOrder = content.sectionOrder ?? defaultSectionOrder;
  const sectionPosition = (section: NonNullable<GeneratedCVContent['sectionOrder']>[number]) => ({
    order: sectionOrder.indexOf(section) + 1,
    hidden: !sectionOrder.includes(section)
  });
  const fullName = [content.personalInfo.firstName, content.personalInfo.lastName].filter(Boolean).join(' ') || 'Ad Soyad';
  const contact = [content.personalInfo.email, content.personalInfo.phone, content.personalInfo.location,
    content.personalInfo.linkedIn, content.personalInfo.website].filter(Boolean);

  return (
    <article className="mx-auto flex aspect-[210/297] w-full max-w-[794px] flex-col space-y-5 overflow-y-auto bg-white px-6 py-8 text-slate-800 shadow-sm sm:px-10 sm:py-10" aria-label="A4 CV önizlemesi">
      <header style={{ order: 0 }} className="border-b-2 border-slate-900 pb-5">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-700">{title}</p>
        <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{fullName}</h2>
        {contact.length > 0 && <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">{contact.map((value, index) => <span key={`${value}-${index}`}>{value}</span>)}</p>}
      </header>

      {content.professionalSummary && <Section title="Profesyonel Özet" {...sectionPosition('summary')}><p className="whitespace-pre-wrap text-sm leading-6">{content.professionalSummary}</p></Section>}

      {content.skills.length > 0 && <Section title="Teknik Beceriler" {...sectionPosition('skills')}><div className="flex flex-wrap gap-2">{content.skills.map((skill, index) => <span key={`${skill.name}-${index}`} className="rounded border border-slate-300 px-2 py-1 text-xs">{skill.name}{skill.level ? ` · ${skillLevelLabels[skill.level] || skill.level}` : ''}</span>)}</div></Section>}

      {content.experiences.length > 0 && <Section title="Deneyim" {...sectionPosition('experiences')}> <div className="space-y-4">{content.experiences.map((item, index) => <div key={`${item.company}-${item.position}-${index}`} className="break-inside-avoid"><div className="flex flex-wrap items-baseline justify-between gap-x-3"><h4 className="text-sm font-semibold">{item.position} · {item.company}</h4>{item.period && <span className="text-xs text-slate-500">{item.period}</span>}</div>{item.description && <p className="mt-1 whitespace-pre-wrap text-sm leading-5">{item.description}</p>}{item.achievements.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{item.achievements.map((achievement, i) => <li key={`${achievement.text}-${i}`}>{achievement.text}</li>)}</ul>}</div>)}</div></Section>}

      {content.education.length > 0 && <Section title="Eğitim" {...sectionPosition('education')}><div className="space-y-3">{content.education.map((item, index) => <div key={`${item.school}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-3"><div><h4 className="text-sm font-semibold">{item.school}</h4><p className="text-sm">{[item.degree, item.department].filter(Boolean).join(' · ')}</p></div>{item.period && <span className="text-xs text-slate-500">{item.period}</span>}</div>)}</div></Section>}

      {content.projects.length > 0 && <Section title="Projeler" {...sectionPosition('projects')}><div className="space-y-3">{content.projects.map((item, index) => <div key={`${item.title}-${index}`}><h4 className="text-sm font-semibold">{item.title}</h4>{item.description && <p className="mt-1 whitespace-pre-wrap text-sm leading-5">{item.description}</p>}{item.technologies.length > 0 && <p className="mt-1 text-xs text-slate-600">{item.technologies.join(' · ')}</p>}{item.link && <a href={item.link} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 break-all text-xs text-brand-700 underline"><ExternalLink className="h-3 w-3" />{item.link}</a>}</div>)}</div></Section>}

      {content.certificates.length > 0 && <Section title="Sertifikalar" {...sectionPosition('certificates')}><ul className="space-y-2">{content.certificates.map((item, index) => <li key={`${item.name}-${index}`} className="text-sm"><strong>{item.name}</strong>{item.issuer && ` · ${item.issuer}`}{item.period && ` · ${item.period}`}</li>)}</ul></Section>}

      {content.languages.length > 0 && <Section title="Yabancı Diller" {...sectionPosition('languages')}><ul className="flex flex-wrap gap-x-5 gap-y-2">{content.languages.map((item, index) => <li key={`${item.name}-${index}`} className="text-sm"><strong>{item.name}</strong>{item.proficiency && ` · ${item.proficiency}`}</li>)}</ul></Section>}

      {(content.extraSections || []).filter(section => section.items.length > 0).map((section, index) => <Section key={`${section.title}-${index}`} title={section.title}><ul className="list-disc space-y-1 pl-5 text-sm">{section.items.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul></Section>)}

      {contact.length === 0 && content.skills.length === 0 && content.experiences.length === 0 && <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500"><FileText className="mb-2 h-4 w-4" />İçerik eklendikçe CV önizlemesi burada gösterilir.</div>}
    </article>
  );
};
