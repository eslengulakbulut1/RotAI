import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { api } from '../../services/api';
import { Input, Textarea } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { CompanyAvatar } from '../../components/common/CompanyAvatar';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { Building2, Globe, ImagePlus, MapPin, Save, Trash2, UploadCloud } from 'lucide-react';

export const EmployerProfilePage: React.FC = () => {
  const { user, updateUserProfile } = useAuth();
  const { showToast } = useData();
  const fileInput = useRef<HTMLInputElement>(null);
  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [location, setLocation] = useState('');
  const [sector, setSector] = useState('');
  const [about, setAbout] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.profile.get().then((profile: any) => {
      if (!active) return;
      const company = profile.user?.company || {};
      setCompanyName(company.name || user?.companyName || ''); setWebsite(company.website || user?.companyWebsite || '');
      setLocation(company.location || profile.location || user?.companyLocation || ''); setAbout(company.description || user?.companyAbout || '');
      setSector(company.sector || user?.companySector || '');
      setLogoUrl(company.logo || user?.companyLogo || '');
    }).catch((reason: any) => { if (active) setError(reason.message || 'Şirket profili yüklenemedi.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.companyAbout, user?.companyLocation, user?.companyLogo, user?.companyName, user?.companySector, user?.companyWebsite]);

  const syncUser = (values: { name?: string; website?: string; location?: string; about?: string; logo?: string | null }) => updateUserProfile({
    companyName: values.name ?? companyName, companyWebsite: values.website ?? website, companyLocation: values.location ?? location,
    companyAbout: values.about ?? about, companyLogo: values.logo === null ? undefined : values.logo ?? logoUrl
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const saved = await api.profile.update({ companyName, companyWebsite: website, companyLocation: location, companySector: sector.trim() || null, companyDescription: about, companyLogo: logoUrl.trim() || null });
      const company = saved.user?.company || {};
      setLogoUrl(company.logo || '');
      updateUserProfile({ companyName: company.name || companyName, companyWebsite: company.website ?? website, companyLocation: company.location ?? location, companySector: company.sector ?? sector, companyAbout: company.description ?? about, companyLogo: company.logo || undefined });
      showToast('Şirket profili kaydedildi.', 'success');
    } catch (reason: any) { setError(reason.message || 'Şirket profili kaydedilemedi.'); showToast(reason.message || 'Şirket profili kaydedilemedi.', 'error'); }
    finally { setSaving(false); }
  };

  const uploadLogo = async (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setError('PNG, JPG veya WEBP biçiminde bir logo seçin.'); return; }
    if (file.size > 2 * 1024 * 1024) { setError('Logo dosyası 2 MB sınırını aşamaz.'); return; }
    setUploading(true); setError('');
    try {
      const result = await api.profile.uploadCompanyLogo(file);
      const nextLogo = result.logoUrl || result.company?.logo;
      setLogoUrl(nextLogo); updateUserProfile({ companyLogo: nextLogo, companyName: result.company?.name || companyName });
      showToast('Şirket logosu yüklendi.', 'success');
    } catch (reason: any) { setError(reason.message || 'Logo yüklenemedi.'); showToast(reason.message || 'Logo yüklenemedi.', 'error'); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  };

  const removeLogo = async () => {
    if (!logoUrl) return;
    setRemovingLogo(true); setError('');
    try {
      await api.profile.update({ companyLogo: null });
      setLogoUrl(''); syncUser({ logo: null }); showToast('Şirket logosu kaldırıldı.', 'success');
    } catch (reason: any) { setError(reason.message || 'Logo kaldırılamadı.'); }
    finally { setRemovingLogo(false); }
  };

  if (loading) return <div className="mx-auto max-w-6xl space-y-5"><div className="h-20 animate-pulse rounded-2xl bg-slate-200"/><div className="grid gap-6 lg:grid-cols-3"><CardSkeleton/><CardSkeleton/></div></div>;

  return <div className="mx-auto max-w-6xl space-y-7">
    <header className="border-b border-slate-200/80 pb-5"><span className="text-xs font-bold uppercase tracking-wider text-blue-700">Kurumsal profil</span><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Şirket Profili</h1><p className="mt-1 text-sm text-slate-500">Şirket markanızı ve adaylara gösterilecek bilgileri yönetin.</p></header>
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
    <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-3">
      <aside className="space-y-5 lg:sticky lg:top-24">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2"><ImagePlus className="h-4 w-4 text-blue-700"/><h2 className="font-semibold text-slate-900">Marka ve logo</h2></div>
          <div className="mt-5 flex flex-col items-center rounded-2xl bg-slate-50/80 p-6 text-center">
            <CompanyAvatar name={companyName || 'Şirketiniz'} logo={logoUrl || null} className="h-24 w-24 rounded-2xl text-2xl shadow-sm" fallbackLabel={`${companyName || 'Şirket'} logo önizlemesi`}/>
            <p className="mt-3 text-sm font-semibold text-slate-800">{companyName || 'Şirket adınız'}</p>
            <p className="mt-1 text-xs text-slate-500">Adaylara gösterilen logo</p>
          </div>
          <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={event => void uploadLogo(event.target.files?.[0])}/>
          <div className="mt-4 grid gap-2"><Button type="button" variant="outline" isLoading={uploading} leftIcon={<UploadCloud className="h-4 w-4"/>} onClick={() => fileInput.current?.click()}>Logo Yükle / Değiştir</Button>{logoUrl && <Button type="button" variant="danger" isLoading={removingLogo} leftIcon={<Trash2 className="h-4 w-4"/>} onClick={() => void removeLogo()}>Logoyu Kaldır</Button>}</div>
          <p className="mt-2 text-center text-xs text-slate-500">PNG, JPG veya WEBP · en fazla 2 MB</p>
          <div className="mt-5 border-t border-slate-100 pt-4"><Input label="Harici logo adresi" type="url" placeholder="https://ornek.com/logo.png" value={logoUrl} onChange={event => setLogoUrl(event.target.value)} helperText="İsterseniz doğrudan görsel URL’si kullanabilirsiniz."/></div>
        </section>
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-blue-700"/><h2 className="font-semibold text-slate-900">Aday görünümü</h2></div><div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4"><div className="flex items-start gap-3"><CompanyAvatar name={companyName || 'Şirketiniz'} logo={logoUrl || null} className="h-12 w-12 rounded-xl"/><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{companyName || 'Şirket adı'}</p><p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500"><MapPin className="h-3.5 w-3.5 shrink-0"/>{location || 'Şirket konumu'}</p>{website && <a href={website} target="_blank" rel="noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs text-blue-700"><Globe className="h-3.5 w-3.5 shrink-0"/>{website}</a>}</div></div>{about && <p className="mt-3 line-clamp-3 text-xs leading-5 text-slate-600">{about}</p>}</div></section>
      </aside>

      <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7 lg:col-span-2">
        <div className="border-b border-slate-100 pb-4"><h2 className="font-semibold text-slate-900">Şirket bilgileri</h2><p className="mt-1 text-sm text-slate-500">Bu bilgiler ilan ve aday ekranlarında şirket profilinizle birlikte gösterilir.</p></div>
        <Input label="Şirket adı" required value={companyName} onChange={event => setCompanyName(event.target.value)}/>
        <div className="grid gap-4 sm:grid-cols-2"><Input label="Web sitesi" type="url" value={website} onChange={event => setWebsite(event.target.value)} leftIcon={<Globe className="h-4 w-4"/>} placeholder="https://sirketiniz.com"/><Input label="Şirket konumu" value={location} onChange={event => setLocation(event.target.value)} leftIcon={<MapPin className="h-4 w-4"/>} placeholder="İstanbul, Türkiye"/><Input label="Sektör / Faaliyet Alanı" value={sector} onChange={event => setSector(event.target.value)} placeholder="Örn. Yazılım ve Teknoloji"/></div>
        <Textarea label="Şirket hakkında" rows={7} value={about} onChange={event => setAbout(event.target.value)} placeholder="Şirketinizin çalışma alanını, kültürünü ve adaylara sunduğu fırsatları anlatın…"/>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="text-xs text-slate-500">Değişiklikler şirket hesabınıza kaydedilir.</p><Button type="submit" isLoading={saving} leftIcon={<Save className="h-4 w-4"/>}>Profili Kaydet</Button></div>
      </section>
    </form>
  </div>;
};
