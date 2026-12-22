import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';

const quickLinks = [
  { label: 'İş İlanları', to: '/jobs' },
  { label: 'CV Analizi', to: '/seeker/cv-analysis' },
  { label: 'Kariyer Ajanı', to: '/seeker/agent' },
  { label: 'İşveren Paneli', to: '/employer/dashboard' },
];

export const Footer: React.FC = () => (
  <footer className="mt-12 bg-slate-950 py-6 text-slate-400">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Logo size="sm" tone="light" />
          <p className="text-xs leading-5 text-slate-400">Yapay zekâ destekli kariyer ve otonom iş ajanı platformu.</p>
        </div>

        <nav aria-label="Hızlı bağlantılar" className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium">
          {quickLinks.map(link => <Link key={link.to} to={link.to} className="transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-400">{link.label}</Link>)}
        </nav>
      </div>

      <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <p>© 2026 RotAI. Tüm hakları saklıdır.</p>
        <p>Üniversite Bitirme Projesi</p>
      </div>
    </div>
  </footer>
);
