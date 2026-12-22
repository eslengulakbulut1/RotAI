import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BriefcaseBusiness, MapPin, Plus, X } from 'lucide-react';
import { api } from '../../services/api';
import { useData } from '../../context/DataContext';
import { Button } from '../../components/common/Button';
import { Input, Textarea } from '../../components/common/Input';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';

type SkillOption = { id: string; name: string };
const fieldClass = 'w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 transition focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10';
const workModes = [{ value: 'HYBRID', label: 'Hibrit' }, { value: 'REMOTE', label: 'Uzaktan' }, { value: 'ONSITE', label: 'Ofisten' }];

export const PostJobPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { showToast } = useData();
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [workType, setWorkType] = useState('HYBRID');
  const [employmentType, setEmploymentType] = useState('FULL_TIME');
  const [experienceLevel, setExperienceLevel] = useState('Mid Level');
  const [description, setDescription] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [requirements, setRequirements] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [knownSkills, setKnownSkills] = useState<SkillOption[]>([]);
  const [salary, setSalary] = useState('');
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const suggestions = useMemo(() => knownSkills.filter(skill => !skills.some(item => item.toLocaleLowerCase('tr-TR') === skill.name.toLocaleLowerCase('tr-TR'))).slice(0, 8), [knownSkills, skills]);

  useEffect(() => {
    let active = true;
    api.skills.getAll().then((items: SkillOption[]) => { if (active) setKnownSkills(items); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    api.jobs.getMine().then((all: any[]) => {
      const job = all.find(item => item.id === id);
      if (!job) throw new Error('İlan bulunamadı veya bu ilanı düzenleme yetkiniz yok.');
      if (active) {
        setTitle(job.title); setLocation(job.location); setWorkType(job.workType); setEmploymentType(job.employmentType); setExperienceLevel(job.experienceLevel); setDescription(job.description);
        setSkills((job.jobSkills || []).map((skill: any) => skill.skill?.name).filter(Boolean));
        setSalary(job.salaryMin != null || job.salaryMax != null ? `${job.salaryMin ?? ''}-${job.salaryMax ?? ''}` : '');
      }
    }).catch((reason: any) => { if (active) setError(reason.message || 'İlan bilgileri yüklenemedi.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const addSkills = (value: string) => {
    const additions = value.split(/[;,]/).map(item => item.trim()).filter(Boolean);
    if (additions.length) setSkills(current => Array.from(new Map([...current, ...additions].map(item => [item.toLocaleLowerCase('tr-TR'), item])).values()));
    setSkillInput('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const known: SkillOption[] = await api.skills.getAll();
      const requested = skills.map(skill => skill.trim()).filter(Boolean);
      const requestedNames = new Set(requested.map(skill => skill.toLocaleLowerCase('tr-TR')));
      const skillIds = known.filter(skill => requestedNames.has(String(skill.name).toLocaleLowerCase('tr-TR'))).map(skill => skill.id);
      const minMax = salary.match(/\d[\d.,]*/g) || [];
      const parseSalary = (value?: string) => value ? Number(value.replace(/[.,]/g, '')) : undefined;
      const fullDescription = [description.trim(), responsibilities.trim() ? `\n\nGörev ve sorumluluklar:\n${responsibilities.trim()}` : '', requirements.trim() ? `\n\nAranan nitelikler:\n${requirements.trim()}` : '', requested.length ? `\n\nTeknik beceriler: ${requested.join(', ')}` : ''].join('');
      const payload = { title: title.trim(), description: fullDescription, location: location.trim(), workType, employmentType, experienceLevel, salaryMin: parseSalary(minMax[0]), salaryMax: parseSalary(minMax[1]), skillIds };
      if (id) await api.jobs.update(id, payload); else await api.jobs.create(payload);
      showToast(id ? 'İlan güncellendi.' : 'İlan yayınlandı.', 'success'); navigate('/employer/jobs');
    } catch (reason: any) { setError(reason.message || 'İlan kaydedilemedi.'); showToast(reason.message || 'İlan kaydedilemedi.', 'error'); }
    finally { setSaving(false); }
  };

  const selectedWorkMode = workModes.find(mode => mode.value === workType)?.label || 'Hibrit';
  const salaryPreview = salary.trim() ? `${salary.replace('-', ' – ')} ₺` : 'Maaş bilgisi paylaşılmadı';

  return <div className="mx-auto max-w-7xl space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
      <div><button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-800" onClick={() => navigate('/employer/jobs')}><ArrowLeft className="h-4 w-4"/>İlanlarıma dön</button><h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{id ? 'İlanı düzenle' : 'Yeni iş ilanı oluştur'}</h1><p className="mt-1 text-sm text-slate-500">Adaylara rolü ve beklentileri anlaşılır biçimde aktarın.</p></div>
      <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">{id ? 'İlan düzenleme' : 'Yeni ilan'}</span>
    </header>
    {loading ? <CardSkeleton/> : <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div><h2 className="font-semibold text-slate-900">Temel pozisyon bilgileri</h2><p className="mt-1 text-sm text-slate-500">İlan kartlarında ve aday aramalarında kullanılacak bilgiler.</p></div>
          <Input label="Pozisyon başlığı" required minLength={3} placeholder="Örn. Kıdemli Ürün Tasarımcısı" value={title} onChange={event => setTitle(event.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2"><Input label="Konum" required minLength={2} placeholder="İstanbul, Türkiye" value={location} onChange={event => setLocation(event.target.value)} leftIcon={<MapPin className="h-4 w-4"/>}/><label className="block text-sm font-medium text-slate-700">Deneyim seviyesi<input className={`${fieldClass} mt-1.5`} value={experienceLevel} onChange={event => setExperienceLevel(event.target.value)} placeholder="Örn. 3+ yıl" /></label></div>
          <fieldset><legend className="mb-2 text-sm font-medium text-slate-700">Çalışma şekli</legend><div className="grid grid-cols-3 gap-2">{workModes.map(mode => <button key={mode.value} type="button" aria-pressed={workType === mode.value} onClick={() => setWorkType(mode.value)} className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${workType === mode.value ? 'border-blue-300 bg-blue-50 text-blue-800 ring-2 ring-blue-600/10' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>{mode.label}</button>)}</div></fieldset>
          <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-slate-700">İstihdam türü<select className={`${fieldClass} mt-1.5`} value={employmentType} onChange={event => setEmploymentType(event.target.value)}><option value="FULL_TIME">Tam zamanlı</option><option value="PART_TIME">Yarı zamanlı</option><option value="CONTRACT">Sözleşmeli</option><option value="INTERNSHIP">Staj</option></select></label><Input label="Maaş aralığı (₺)" placeholder="90000-120000" value={salary} onChange={event => setSalary(event.target.value)} helperText="İsteğe bağlı; ör. 90000-120000" /></div>
        </section>
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div><h2 className="font-semibold text-slate-900">İş tanımı ve beklentiler</h2><p className="mt-1 text-sm text-slate-500">Rolün katkısını ve günlük sorumlulukları açıklayın.</p></div>
          <Textarea label="İş tanımı" required minLength={10} rows={6} placeholder="Bu rolde çalışacak kişinin katkı alanını anlatın…" value={description} onChange={event => setDescription(event.target.value)} />
          <Textarea label="Görev ve sorumluluklar" rows={4} placeholder="Her satıra bir sorumluluk yazın" value={responsibilities} onChange={event => setResponsibilities(event.target.value)} />
          <Textarea label="Aranan nitelikler" rows={4} placeholder="Deneyim, eğitim veya çalışma biçimine ilişkin beklentiler" value={requirements} onChange={event => setRequirements(event.target.value)} />
        </section>
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div><h2 className="font-semibold text-slate-900">Teknik beceriler ve eşleştirme etiketleri</h2><p className="mt-1 text-sm text-slate-500">Beceri adı yazıp Enter veya virgül ile ekleyin. Yalnızca sistemde kayıtlı olanlar yapılandırılmış eşleştirmeye bağlanır.</p></div>
          <label className="block text-sm font-medium text-slate-700">Beceri ekle<div className="mt-1.5 flex gap-2"><input className={fieldClass} value={skillInput} onChange={event => { const value = event.target.value; if (value.includes(',')) addSkills(value); else setSkillInput(value); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addSkills(skillInput); } }} placeholder="Örn. React, SQL, Figma"/><Button type="button" variant="outline" aria-label="Beceri ekle" onClick={() => addSkills(skillInput)}><Plus className="h-4 w-4"/></Button></div></label>
          <div className="flex min-h-12 flex-wrap gap-2">{skills.map(skill => <span key={skill} className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800">{skill}<button type="button" aria-label={`${skill} becerisini kaldır`} onClick={() => setSkills(current => current.filter(item => item !== skill))} className="rounded-full p-0.5 hover:bg-blue-100"><X className="h-3.5 w-3.5"/></button></span>)}{!skills.length && <span className="text-sm text-slate-400">Henüz beceri eklenmedi</span>}</div>
          {suggestions.length > 0 && <div><p className="mb-2 text-xs font-medium text-slate-500">Hızlı öneriler</p><div className="flex flex-wrap gap-2">{suggestions.map(skill => <button key={skill.id} type="button" onClick={() => setSkills(current => [...current, skill.name])} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800">+ {skill.name}</button>)}</div></div>}
        </section>
        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
        <div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" onClick={() => navigate('/employer/jobs')}>Vazgeç</Button><Button type="submit" isLoading={saving} leftIcon={<BriefcaseBusiness className="h-4 w-4"/>}>{id ? 'Değişiklikleri kaydet' : 'İlanı yayınla'}</Button></div>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-24">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"><div className="bg-gradient-to-r from-slate-900 to-blue-900 px-5 py-4 text-white"><p className="text-xs font-semibold text-blue-200">ADAY GÖRÜNÜMÜ</p><h2 className="mt-1 font-semibold">Canlı ilan önizlemesi</h2></div><div className="space-y-4 p-5"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BriefcaseBusiness className="h-5 w-5"/></div><div><h3 className="text-lg font-semibold text-slate-900">{title || 'Pozisyon başlığı'}</h3><p className="mt-1 text-sm text-slate-500">Şirketiniz</p></div><div className="flex flex-wrap gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{location || 'Konum'}</span><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">{selectedWorkMode}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{employmentType === 'FULL_TIME' ? 'Tam zamanlı' : employmentType === 'PART_TIME' ? 'Yarı zamanlı' : employmentType === 'CONTRACT' ? 'Sözleşmeli' : 'Staj'}</span></div><p className="text-sm font-medium text-slate-700">{salaryPreview}</p>{description && <p className="line-clamp-5 whitespace-pre-line text-sm leading-6 text-slate-600">{description}</p>}{skills.length > 0 && <div className="flex flex-wrap gap-1.5">{skills.slice(0, 8).map(skill => <span key={skill} className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600">{skill}</span>)}</div>}</div></section>
        <p className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-5 text-blue-900">İlan yayınlandıktan sonra adaylar ilana başvurabilir. Eşleştirme için sistemde kayıtlı beceriler kullanılır.</p>
      </aside>
    </form>}
  </div>;
};
