import React from 'react';
import { Link } from 'react-router-dom';

interface LogoProps {
  size?: 'sm' | 'md' | 'navbar';
  tone?: 'dark' | 'light';
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', tone = 'dark', className = '' }) => (
  <Link to="/" aria-label="RotAI ana sayfa" className={`inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap ${className}`}>
    <img src="/rotai-logo.png" alt="" aria-hidden="true" className={`${size === 'sm' ? 'h-8 w-8' : size === 'navbar' ? 'h-9 w-9 sm:h-10 sm:w-10' : 'h-9 w-9'} object-contain`} />
    <span className={`font-extrabold tracking-tight ${size === 'sm' ? 'text-sm' : 'text-xl'} ${tone === 'light' ? 'text-white' : 'text-slate-900'}`}>
      Rot<span className="text-[#2563EB]">AI</span>
    </span>
  </Link>
);
