import React from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { GeneratedCVContent, GeneratedCVRecord } from '../../types/tailoredCv';

type Evidence = NonNullable<GeneratedCVRecord['sourceSnapshot']['evidence']>[number];
type FieldDefinition = { key: string; label: string; multiline?: boolean; select?: Array<string | { value: string; label: string }>; full?: boolean };
type SourceOption = { value: string; label: string; create: () => Record<string, any> };

const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
const field = (key: string, label: string, options: Partial<FieldDefinition> = {}): FieldDefinition => ({ key, label, ...options });

const skillsFrom = (evidence: Evidence[]): SourceOption[] => evidence.flatMap(item => {
  if (item.kind === 'skill' && item.data?.name) return [{
    value: item.id, label: `${item.data.name} · CV becerisi`,
    create: () => ({ name: item.data.name, category: item.data.category || null, level: item.data.level || null, sourceEvidenceIds: [item.id] })
  }];
  if (item.kind === 'project' && Array.isArray(item.data?.technologies)) return item.data.technologies.map((technology: string) => ({
    value: `${item.id}:${technology}`, label: `${technology} · ${item.data.title} projesi`,
    create: () => ({ name: technology, category: null, level: null, sourceEvidenceIds: [item.id] })
  }));
  return [];
});

const sourceOptionsFor = (kind: string, evidence: Evidence[]): SourceOption[] => evidence.filter(item => item.kind === kind).map(item => {
  const data = item.data || {};
  switch (kind) {
    case 'experience': return { value: item.id, label: `${data.position || 'Deneyim'} · ${data.company || ''}`, create: () => ({ position: data.position, company: data.company, period: data.period || null, description: data.description || '', achievements: [], sourceEvidenceIds: [item.id] }) };
    case 'education': return { value: item.id, label: `${data.school || 'Eğitim'} · ${data.department || ''}`, create: () => ({ school: data.school, department: data.department, degree: data.degree || null, period: data.period || null, sourceEvidenceIds: [item.id] }) };
    case 'project': return { value: item.id, label: `${data.title || 'Proje'}`, create: () => ({ title: data.title, description: data.description || null, technologies: Array.isArray(data.technologies) ? data.technologies : [], link: data.link || null, sourceEvidenceIds: [item.id] }) };
    case 'certificate': return { value: item.id, label: `${data.name || 'Sertifika'}`, create: () => ({ name: data.name, issuer: data.issuer || null, period: data.period || null, sourceEvidenceIds: [item.id] }) };
    case 'language': return { value: item.id, label: `${data.name || 'Dil'}`, create: () => ({ name: data.name, proficiency: data.proficiency || null, sourceEvidenceIds: [item.id] }) };
    default: return { value: item.id, label: item.text, create: () => ({}) };
  }
});

const Section: React.FC<{ title: string; note?: string; children: React.ReactNode }> = ({ title, note, children }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <div className="mb-4"><h3 className="font-bold text-slate-900">{title}</h3>{note && <p className="mt-1 text-xs leading-5 text-slate-500">{note}</p>}</div>
    {children}
  </section>
);

const ArrayEditor: React.FC<{
  title: string; value: Array<Record<string, any>>; fields: FieldDefinition[];
  onChange: (value: Array<Record<string, any>>) => void; sources?: SourceOption[];
}> = ({ title, value, fields, onChange, sources = [] }) => {
  const update = (index: number, key: string, nextValue: unknown) => onChange(value.map((item, i) => {
    if (i !== index) return item;
    let updated = { ...item, [key]: nextValue };
    if (key === 'name' && typeof nextValue === 'string') {
      const matchingSource = sources.map(source => source.create()).find(source => source.name?.toLocaleLowerCase('tr') === nextValue.trim().toLocaleLowerCase('tr'));
      if (matchingSource) updated = { ...updated, sourceEvidenceIds: matchingSource.sourceEvidenceIds };
    }
    return updated;
  }));
  const move = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= value.length) return;
    const next = [...value];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
  };
  const updateAchievement = (index: number, achievementIndex: number, text: string) => onChange(value.map((item, i) => i === index ? {
    ...item,
    achievements: (item.achievements || []).map((achievement: any, j: number) => j === achievementIndex ? { ...achievement, text } : achievement)
  } : item));
  const availableSources = sources.filter(source => {
    const candidate = source.create();
    return !value.some(item => candidate.name && item.name
      ? String(item.name).toLocaleLowerCase('tr') === String(candidate.name).toLocaleLowerCase('tr')
      : candidate.sourceEvidenceIds?.some((id: string) => item.sourceEvidenceIds?.includes(id)));
  });

  return (
    <Section title={title} note={sources.length ? 'Yeni kayıt yalnızca analiz edilmiş CV kaynak verilerinden eklenebilir.' : 'Bu bölümde eklenebilecek yeni kaynak kaydı bulunmuyor.'}>
      {availableSources.length > 0 && <select aria-label={`${title} kaynak kaydından ekle`} className={`${inputClass} mb-3`} value="" onChange={event => {
        const selected = sources.find(option => option.value === event.target.value);
        if (selected) onChange([...value, selected.create()]);
      }}><option value="">Kaynak CV’den ekle…</option>{availableSources.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>}
      <div className="space-y-3">
        {value.map((item, index) => <div key={`${item.sourceEvidenceIds?.[0] || 'entry'}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <div className="mb-3 flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Kayıt {index + 1}</span><div className="flex items-center"><button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`${title} kaydını yukarı taşı`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 disabled:opacity-40"><ArrowUp className="h-4 w-4" /></button><button type="button" disabled={index === value.length - 1} onClick={() => move(index, 1)} aria-label={`${title} kaydını aşağı taşı`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 disabled:opacity-40"><ArrowDown className="h-4 w-4" /></button><button type="button" onClick={() => onChange(value.filter((_, i) => i !== index))} aria-label={`${title} kaydını sil`} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button></div></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(definition => <label key={definition.key} className={`block text-xs font-semibold text-slate-600 ${definition.full ? 'sm:col-span-2' : ''}`}>
              {definition.label}
              {definition.select ? <select className={`${inputClass} mt-1`} value={item[definition.key] ?? ''} onChange={event => update(index, definition.key, event.target.value || null)}><option value="">Belirtilmemiş</option>{definition.select.map(option => typeof option === 'string' ? <option key={option} value={option}>{option}</option> : <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                : definition.multiline ? <textarea rows={3} className={`${inputClass} mt-1 resize-y`} value={item[definition.key] ?? ''} onChange={event => update(index, definition.key, event.target.value)} />
                  : <input className={`${inputClass} mt-1`} value={item[definition.key] ?? ''} onChange={event => update(index, definition.key, event.target.value)} />}
            </label>)}
          </div>
          {Array.isArray(item.technologies) && <label className="mt-3 block text-xs font-semibold text-slate-600">Teknolojiler (virgülle ayırın)<input className={`${inputClass} mt-1`} value={item.technologies.join(', ')} onChange={event => update(index, 'technologies', event.target.value.split(',').map((part: string) => part.trim()).filter(Boolean))} /></label>}
          {Array.isArray(item.achievements) && <div className="mt-3 space-y-2"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-600">Başarı / katkı maddeleri</span><button type="button" onClick={() => update(index, 'achievements', [...item.achievements, { text: '', sourceEvidenceIds: item.sourceEvidenceIds }])} className="text-xs font-semibold text-brand-700">+ Madde ekle</button></div>{item.achievements.map((achievement: any, achievementIndex: number) => <div key={achievementIndex} className="flex gap-2"><textarea rows={2} className={`${inputClass} resize-y`} value={achievement.text} onChange={event => updateAchievement(index, achievementIndex, event.target.value)} aria-label={`Başarı maddesi ${achievementIndex + 1}`} /><button type="button" onClick={() => update(index, 'achievements', item.achievements.filter((_: any, j: number) => j !== achievementIndex))} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700" aria-label="Başarı maddesini sil"><Trash2 className="h-4 w-4" /></button></div>)}</div>}
          {item.sourceEvidenceIds?.length > 0 && <p className="mt-3 text-[11px] text-emerald-700">✓ Kaynak CV kanıtı bağlı</p>}
        </div>)}
        {value.length === 0 && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">Bu bölümde içerik yok. Kaynak CV’deki bir kaydı seçerek ekleyebilirsiniz.</p>}
      </div>
    </Section>
  );
};

export const CVEditor: React.FC<{
  content: GeneratedCVContent; onChange: (content: GeneratedCVContent) => void;
  record: GeneratedCVRecord; title: string; onTitleChange: (title: string) => void;
}> = ({ content, onChange, record, title, onTitleChange }) => {
  const evidence = record.sourceSnapshot.evidence || [];
  const defaultSectionOrder: NonNullable<GeneratedCVContent['sectionOrder']> = ['summary', 'skills', 'experiences', 'education', 'projects', 'certificates', 'languages'];
  const sectionLabels: Record<NonNullable<GeneratedCVContent['sectionOrder']>[number], string> = {
    summary: 'Profesyonel Özet', skills: 'Teknik Beceriler', experiences: 'Deneyimler', education: 'Eğitim',
    projects: 'Projeler', certificates: 'Sertifikalar', languages: 'Yabancı Diller'
  };
  const sectionOrder = content.sectionOrder ?? defaultSectionOrder;
  const setSectionOrder = (next: NonNullable<GeneratedCVContent['sectionOrder']>) => onChange({ ...content, sectionOrder: next });
  const changePersonal = (key: keyof GeneratedCVContent['personalInfo'], value: string) => onChange({ ...content, personalInfo: { ...content.personalInfo, [key]: value || null } });
  const changeSummary = (value: string) => {
    const availableSummaryEvidence = evidence.filter(item => ['summary', 'skill', 'experience', 'education', 'project', 'certificate'].includes(item.kind)).map(item => item.id);
    onChange({ ...content, professionalSummary: value, professionalSummaryEvidenceIds: value.trim() ? (content.professionalSummaryEvidenceIds.length ? content.professionalSummaryEvidenceIds : availableSummaryEvidence.slice(0, 5)) : [] });
  };
  const personalFields: Array<{ key: keyof GeneratedCVContent['personalInfo']; label: string; type?: string }> = [
    { key: 'firstName', label: 'Ad' }, { key: 'lastName', label: 'Soyad' }, { key: 'email', label: 'E-posta', type: 'email' },
    { key: 'phone', label: 'Telefon', type: 'tel' }, { key: 'location', label: 'Konum' }, { key: 'linkedIn', label: 'LinkedIn' }, { key: 'website', label: 'Web sitesi' }
  ];

  return <div className="space-y-4">
    <Section title="CV başlığı"><label className="block text-xs font-semibold text-slate-600">Başlık<input required className={`${inputClass} mt-1`} maxLength={160} value={title} onChange={event => onTitleChange(event.target.value)} /></label></Section>
    <Section title="CV bölümlerinin sırası" note="Bölümleri taşıyın. Çıkardığınız bölümün içeriği silinmez; listeden tekrar ekleyebilirsiniz.">
      <ol className="space-y-2">{sectionOrder.map((key, index) => <li key={key} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"><span className="text-sm font-medium text-slate-700">{index + 1}. {sectionLabels[key]}</span><div className="flex"><button type="button" disabled={index === 0} onClick={() => { const next = [...sectionOrder]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setSectionOrder(next); }} aria-label={`${sectionLabels[key]} bölümünü yukarı taşı`} className="rounded p-2 text-slate-500 hover:bg-slate-200 disabled:opacity-40"><ArrowUp className="h-4 w-4" /></button><button type="button" disabled={index === sectionOrder.length - 1} onClick={() => { const next = [...sectionOrder]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; setSectionOrder(next); }} aria-label={`${sectionLabels[key]} bölümünü aşağı taşı`} className="rounded p-2 text-slate-500 hover:bg-slate-200 disabled:opacity-40"><ArrowDown className="h-4 w-4" /></button><button type="button" onClick={() => setSectionOrder(sectionOrder.filter(section => section !== key))} aria-label={`${sectionLabels[key]} bölümünü CV'den çıkar`} className="rounded p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button></div></li>)}</ol>
      {defaultSectionOrder.some(key => !sectionOrder.includes(key)) && <label className="mt-3 block text-xs font-semibold text-slate-600">CV’ye bölüm ekle<select className={`${inputClass} mt-1`} value="" onChange={event => { const key = event.target.value as typeof defaultSectionOrder[number]; if (key) setSectionOrder([...sectionOrder, key]); }}><option value="">Bölüm seçin…</option>{defaultSectionOrder.filter(key => !sectionOrder.includes(key)).map(key => <option key={key} value={key}>{sectionLabels[key]}</option>)}</select></label>}
    </Section>
    <Section title="Kişisel Bilgiler" note="Kişisel alan değişiklikleri kaynak CV kanıtıyla backend tarafından doğrulanır."><div className="grid gap-3 sm:grid-cols-2">{personalFields.map(item => <label key={item.key} className="block text-xs font-semibold text-slate-600">{item.label}<input type={item.type || 'text'} className={`${inputClass} mt-1`} value={content.personalInfo[item.key] || ''} onChange={event => changePersonal(item.key, event.target.value)} /></label>)}</div></Section>
    <Section title="Profesyonel Özet" note="Özeti düzenleyin. Yeni bir özet yazıldığında kaynak CV kanıtları otomatik bağlanır."><textarea rows={5} className={`${inputClass} resize-y`} value={content.professionalSummary} onChange={event => changeSummary(event.target.value)} />{content.professionalSummaryEvidenceIds.length > 0 && <p className="mt-2 text-[11px] text-emerald-700">✓ Kaynak CV kanıtı bağlı</p>}</Section>
    <ArrayEditor title="Teknik Beceriler" value={content.skills as any} onChange={skills => onChange({ ...content, skills: skills as GeneratedCVContent['skills'] })} sources={skillsFrom(evidence)} fields={[field('name', 'Beceri'), field('category', 'Kategori'), field('level', 'Seviye', { select: [{ value: 'Beginner', label: 'Başlangıç' }, { value: 'Intermediate', label: 'Orta' }, { value: 'Expert', label: 'İleri' }] })]} />
    <ArrayEditor title="Deneyimler" value={content.experiences as any} onChange={experiences => onChange({ ...content, experiences: experiences as GeneratedCVContent['experiences'] })} sources={sourceOptionsFor('experience', evidence)} fields={[field('position', 'Pozisyon'), field('company', 'Şirket'), field('period', 'Dönem'), field('description', 'Açıklama', { multiline: true, full: true })]} />
    <ArrayEditor title="Eğitim" value={content.education as any} onChange={education => onChange({ ...content, education: education as GeneratedCVContent['education'] })} sources={sourceOptionsFor('education', evidence)} fields={[field('school', 'Kurum'), field('department', 'Bölüm'), field('degree', 'Derece'), field('period', 'Dönem')]} />
    <ArrayEditor title="Projeler" value={content.projects as any} onChange={projects => onChange({ ...content, projects: projects as GeneratedCVContent['projects'] })} sources={sourceOptionsFor('project', evidence)} fields={[field('title', 'Proje adı'), field('link', 'Bağlantı'), field('description', 'Açıklama', { multiline: true, full: true })]} />
    <ArrayEditor title="Sertifikalar" value={content.certificates as any} onChange={certificates => onChange({ ...content, certificates: certificates as GeneratedCVContent['certificates'] })} sources={sourceOptionsFor('certificate', evidence)} fields={[field('name', 'Sertifika'), field('issuer', 'Kurum'), field('period', 'Dönem')]} />
    <ArrayEditor title="Yabancı Diller" value={content.languages as any} onChange={languages => onChange({ ...content, languages: languages as GeneratedCVContent['languages'] })} sources={sourceOptionsFor('language', evidence)} fields={[field('name', 'Dil'), field('proficiency', 'Seviye')]} />
    <Section title="CV'deki diğer bölümler" note="Kaynak CV’deki özel başlıklar ve maddeler taslağa taşınır. İçerik kaynak CV verisiyle sınırlıdır.">
      {record.sourceSnapshot.analysis?.extraSections?.length ? <div className="space-y-3">
        <select aria-label="Kaynak CV'den özel bölüm ekle" className={inputClass} value="" onChange={event => {
          const source = record.sourceSnapshot.analysis?.extraSections?.[Number(event.target.value)];
          if (!source || (content.extraSections || []).some(section => section.title === source.title)) return;
          onChange({ ...content, extraSections: [...(content.extraSections || []), { title: source.title, items: [...source.items] }] });
        }}><option value="">Kaynak CV’den bölüm ekle…</option>{record.sourceSnapshot.analysis.extraSections.map((section, index) => <option key={`${section.title}-${index}`} value={index} disabled={(content.extraSections || []).some(item => item.title === section.title)}>{section.title}</option>)}</select>
        {(content.extraSections || []).map((section, index) => <div key={`${section.title}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between"><h4 className="text-sm font-semibold text-slate-800">{section.title}</h4><button type="button" onClick={() => onChange({ ...content, extraSections: (content.extraSections || []).filter((_, i) => i !== index) })} aria-label={`${section.title} bölümünü kaldır`} className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button></div>
          <ul className="mt-2 space-y-2">{section.items.map((item, itemIndex) => <li key={`${item}-${itemIndex}`} className="flex items-start justify-between gap-2 rounded-lg bg-white p-2 text-sm text-slate-700"><span>{item}</span><button type="button" onClick={() => onChange({ ...content, extraSections: (content.extraSections || []).map((entry, i) => i === index ? { ...entry, items: entry.items.filter((_, j) => j !== itemIndex) } : entry) })} aria-label={`${section.title} maddesini kaldır`} className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button></li>)}</ul>
        </div>)}
        {!(content.extraSections || []).length && <p className="text-sm text-slate-500">Taslağa eklenmiş özel bölüm yok.</p>}
      </div> : <p className="text-sm text-slate-500">Kaynak CV analizinde standart dışı bölüm bulunmuyor.</p>}
    </Section>
  </div>;
};
