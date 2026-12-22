import React from 'react';
import { ApplicationStatus } from '../../types';
import { applicationStatusLabels, enumLabel } from '../../services/mappers';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'brand' | 'slate' | 'success' | 'warning' | 'purple' | 'danger' | 'info';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'slate',
  size = 'sm',
  className = ''
}) => {
  const variantStyles = {
    brand: 'bg-brand-50 text-brand-700 border-brand-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    info: 'bg-sky-50 text-sky-700 border-sky-200'
  };

  const sizeStyles = {
    sm: 'px-2.5 py-0.5 text-xs font-medium',
    md: 'px-3 py-1 text-sm font-medium'
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: ApplicationStatus; size?: 'sm' | 'md' }> = ({
  status,
  size = 'sm'
}) => {
  const config: Record<ApplicationStatus, { variant: 'brand' | 'warning' | 'purple' | 'success' | 'danger'; label: string }> = {
    Başvuruldu: { variant: 'brand', label: 'Başvuruldu' },
    İnceleniyor: { variant: 'warning', label: 'İnceleniyor' },
    Mülakat: { variant: 'purple', label: applicationStatusLabels.INTERVIEW },
    'Kabul Edildi': { variant: 'success', label: applicationStatusLabels.ACCEPTED },
    Olumsuz: { variant: 'danger', label: 'Olumsuz' }
  };

  const current = config[status] || { variant: 'slate', label: enumLabel(applicationStatusLabels, status, 'Durum güncellendi') };

  return (
    <Badge variant={current.variant} size={size}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-75"></span>
      {current.label}
    </Badge>
  );
};
