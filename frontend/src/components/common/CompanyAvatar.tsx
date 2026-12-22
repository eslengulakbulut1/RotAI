import React, { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';

export const CompanyAvatar: React.FC<{ name: string; logo?: string | null; className?: string; fallbackLabel?: string }> = ({ name, logo, className = 'h-10 w-10 rounded-xl', fallbackLabel }) => {
  const [failed, setFailed] = useState(!logo);
  useEffect(() => setFailed(!logo), [logo]);
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toLocaleUpperCase('tr-TR')).join('');
  if (!logo || failed) return <div aria-label={fallbackLabel || `${name} logosu`} role="img" className={`${className} inline-flex shrink-0 items-center justify-center border border-brand-100 bg-brand-50 font-bold text-brand-700`}>
    {initials || <Building2 className="h-5 w-5" />}
  </div>;
  return <img src={logo} alt={fallbackLabel || `${name} logosu`} onError={() => setFailed(true)} className={`${className} shrink-0 border border-slate-100 object-cover`} />;
};
