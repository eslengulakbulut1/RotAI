import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { Logo } from '../components/common/Logo';
import { Mail, Lock, User, Building, CheckCircle2, UserCheck, Briefcase, Upload, Camera } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [role, setRole] = useState<UserRole>('seeker');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState<'erkek' | 'kadin' | 'belirtilmedi'>('belirtilmedi');
  const [avatar, setAvatar] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Junior (0-2 Yıl)');
  const [companyName, setCompanyName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatar(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (password !== confirmPassword) {
      setErrorMsg('Girilen şifreler birbiriyle eşleşmiyor.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Şifreniz en az 6 karakter olmalıdır.');
      return;
    }

    setIsLoading(true);

    try {
      const createdUser = await register({
        firstName,
        lastName,
        email,
        password,
        role,
        gender,
        avatar,
        title: role === 'seeker' ? title : undefined,
        experienceLevel: role === 'seeker' ? experienceLevel : undefined,
        companyName: role === 'employer' ? companyName : undefined
      });
      navigate(createdUser.role === 'employer' ? '/employer/dashboard' : '/seeker/cv-analysis');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Kayıt oluşturulamadı. Lütfen tekrar deneyin.');
    } finally { setIsLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-center lg:hidden"><Logo /></div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-slate-900">Hesap Oluşturun</h2>
        <p className="text-sm text-slate-500">
          Rolünüzü seçin ve RotAI dünyasına katılın.
        </p>
      </div>

      {/* Role Selection Grid */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wider">
          Kullanıcı Tipi Seçin *
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div
            onClick={() => setRole('seeker')}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
              role === 'seeker'
                ? 'border-brand-600 bg-brand-50/50 shadow-sm'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                role === 'seeker' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
              }`}>
                <UserCheck className="w-4 h-4" />
              </div>
              {role === 'seeker' && <CheckCircle2 className="w-5 h-5 text-brand-600" />}
            </div>
            <h4 className="font-bold text-sm text-slate-900">İş Arayan</h4>
            <p className="text-xs text-slate-500 mt-0.5">İlanlara başvur, kariyerini büyüt.</p>
          </div>

          <div
            onClick={() => setRole('employer')}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
              role === 'employer'
                ? 'border-brand-600 bg-brand-50/50 shadow-sm'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                role === 'employer' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500'
              }`}>
                <Building className="w-4 h-4" />
              </div>
              {role === 'employer' && <CheckCircle2 className="w-5 h-5 text-brand-600" />}
            </div>
            <h4 className="font-bold text-sm text-slate-900">İşveren</h4>
            <p className="text-xs text-slate-500 mt-0.5">İlan yayınla, yetenekleri bul.</p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Ad *"
            type="text"
            required
            placeholder="Örn: Ayşe"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            leftIcon={<User className="w-4 h-4" />}
          />

          <Input
            label="Soyad *"
            type="text"
            required
            placeholder="Örn: Yılmaz"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            leftIcon={<User className="w-4 h-4" />}
          />
        </div>

        {/* Gender & Optional Profile Photo */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
              Cinsiyet
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as 'erkek' | 'kadin' | 'belirtilmedi')}
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 focus:border-brand-500 text-slate-900"
            >
              <option value="belirtilmedi">Belirtmek İstemiyorum</option>
              <option value="kadin">Kadın</option>
              <option value="erkek">Erkek</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
              Profil Fotoğrafı (Opsiyonel)
            </label>
            <div className="flex items-center gap-2">
              {avatar ? (
                <div className="relative flex items-center gap-2">
                  <img src={avatar} alt="Profil Önizleme" className="w-10 h-10 rounded-xl object-cover border border-slate-300" />
                  <button
                    type="button"
                    onClick={() => setAvatar(undefined)}
                    className="text-xs text-rose-600 hover:underline font-semibold"
                  >
                    Kaldır
                  </button>
                </div>
              ) : (
                <label className="flex-1 cursor-pointer">
                  <span className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors">
                    <Camera className="w-3.5 h-3.5 text-brand-600" /> Fotoğraf Seç
                  </span>
                  <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                </label>
              )}
            </div>
          </div>
        </div>

        {role === 'seeker' && (
          <>
            <Input
              label="Meslek / Pozisyon *"
              type="text"
              required
              placeholder="Örn: Frontend Developer"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              leftIcon={<Briefcase className="w-4 h-4" />}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                Deneyim Seviyesi *
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-brand-500 focus:border-brand-500 text-slate-900"
              >
                <option value="Junior (0-2 Yıl)">Junior (0-2 Yıl)</option>
                <option value="Mid Level (2-5 Yıl)">Mid Level (2-5 Yıl)</option>
                <option value="Senior (5+ Yıl)">Senior (5+ Yıl)</option>
                <option value="Lead / Executive">Lead / Executive</option>
              </select>
            </div>
          </>
        )}

        {role === 'employer' && (
          <Input
            label="Şirket / Kurum Adı *"
            type="text"
            required
            placeholder="Örn: Trendyol Teknoloji A.Ş."
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            leftIcon={<Building className="w-4 h-4" />}
          />
        )}

        <Input
          label="E-posta Adresi *"
          type="email"
          required
          placeholder="ayse@test.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4" />}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Şifre *"
            type="password"
            required
            placeholder="En az 6 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
          />

          <Input
            label="Şifre Tekrar *"
            type="password"
            required
            placeholder="Şifreyi tekrar yazın"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
          />
        </div>

        <div className="text-xs text-slate-500 leading-relaxed">
          Kayıt olarak RotAI{' '}
          <a href="#" className="text-brand-600 underline">Kullanım Koşulları</a>'nı ve{' '}
          <a href="#" className="text-brand-600 underline">Gizlilik Politikası</a>'nı kabul etmiş olursunuz.
        </div>

        <Button type="submit" variant="primary" className="w-full py-3" isLoading={isLoading}>
          {role === 'employer' ? 'İşveren Hesabı Oluştur' : 'Aday Hesabı Oluştur'}
        </Button>
      </form>

      <div className="text-center text-xs text-slate-500 pt-4 border-t border-slate-100">
        Zaten bir hesabınız var mı?{' '}
        <Link to="/login" className="font-bold text-brand-600 hover:underline">
          Giriş Yapın
        </Link>
      </div>
    </div>
  );
};
