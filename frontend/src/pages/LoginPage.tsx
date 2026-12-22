import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { Logo } from '../components/common/Logo';
import { Mail, Lock, UserCheck, Building2, Sparkles } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loginDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('seeker');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const finishLogin = (role: UserRole) => {
    const from = (location.state as { from?: unknown } | null)?.from;
    const safeFrom = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\') && !/[\u0000-\u001f]/.test(from) ? from : '';
    const path = safeFrom ? safeFrom.split(/[?#]/, 1)[0] : '';
    const allowedForRole = (role === 'seeker' ? path.startsWith('/seeker/') : path.startsWith('/employer/')) || path.startsWith('/jobs/');
    const destination = safeFrom && allowedForRole
      ? safeFrom
      : role === 'employer' ? '/employer/dashboard' : '/seeker/dashboard';
    navigate(destination, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');
    try {
      const authenticatedUser = await login(selectedRole, email, password);
      finishLogin(authenticatedUser.role);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Giriş yapılamadı. Bilgilerinizi kontrol edin.');
    } finally { setIsLoading(false); }
  };

  const handleQuickDemoLogin = async (role: UserRole) => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const authenticatedUser = await loginDemo(role);
      finishLogin(authenticatedUser.role);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Demo hesabına giriş yapılamadı.');
    } finally { setIsLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-center lg:hidden"><Logo /></div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-slate-900">Tekrar Hoş Geldiniz</h2>
        <p className="text-sm text-slate-500">
          RotAI hesabınıza giriş yapın ve fırsatları yönetin.
        </p>
      </div>

      {errorMsg && <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">{errorMsg}</div>}

      {/* Quick Demo Login Shortcut Buttons */}
      <div className="bg-brand-50/70 border border-brand-100 rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-brand-700">
          <Sparkles className="w-4 h-4 text-brand-600" />
          <span>Hızlı Demo Girişi (1-Tıkla İnceleme)</span>
        </div>
        <p className="text-xs text-slate-600">
          Bitirme projesi değerlendirmesi için hazır hesaplarla giriş yapabilirsiniz:
        </p>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void handleQuickDemoLogin('seeker')}
            className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white border border-brand-200 text-xs font-semibold text-brand-700 hover:bg-brand-100 transition-colors shadow-sm"
          >
            <UserCheck className="w-3.5 h-3.5" />
            İş Arayan Girişi
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void handleQuickDemoLogin('employer')}
            className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors shadow-sm"
          >
            <Building2 className="w-3.5 h-3.5 text-sky-400" />
            İşveren Girişi
          </button>
        </div>
      </div>

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Role Select Switcher */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
            Giriş Yapılacak Rol
          </label>
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setSelectedRole('seeker')}
              className={`py-2 text-xs font-bold rounded-lg transition-all ${
                selectedRole === 'seeker'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              İş Arayan
            </button>
            <button
              type="button"
              onClick={() => setSelectedRole('employer')}
              className={`py-2 text-xs font-bold rounded-lg transition-all ${
                selectedRole === 'employer'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              İşveren (Şirket)
            </button>
          </div>
        </div>

        <Input
          label="E-posta Adresi"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4" />}
        />

        <Input
          label="Şifre"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock className="w-4 h-4" />}
        />

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
            <input type="checkbox" defaultChecked className="rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
            Beni Hatırla
          </label>
          <a href="#" className="font-medium text-brand-600 hover:underline">
            Şifremi Unuttum?
          </a>
        </div>

        <Button type="submit" variant="primary" className="w-full py-3" isLoading={isLoading}>
          Giriş Yap
        </Button>
      </form>

      <div className="text-center text-xs text-slate-500 pt-4 border-t border-slate-100">
        Hesabınız yok mu?{' '}
        <Link to="/register" className="font-bold text-brand-600 hover:underline">
          Hemen Ücretsiz Kaydolun
        </Link>
      </div>
    </div>
  );
};
