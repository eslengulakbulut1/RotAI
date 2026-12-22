import React from 'react';
import { useData } from '../../context/DataContext';
import { Search, MapPin, Filter, RotateCcw } from 'lucide-react';
import { Input, Select } from '../common/Input';
import { Button } from '../common/Button';

export const JobFilter: React.FC = () => {
  const { filters, setFilters, resetFilters } = useData();

  const handleInputChange = (field: keyof typeof filters, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-sm mb-8 space-y-4">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-brand-600" />
          <h3 className="text-base font-bold text-slate-900">İş İlanlarında Filtrele & Ara</h3>
        </div>
        <button
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand-600 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Sıfırla
        </button>
      </div>

      {/* Primary Row: Search & Location */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          placeholder="Pozisyon, yetenek veya şirket adı ara..."
          value={filters.search}
          onChange={(e) => handleInputChange('search', e.target.value)}
          leftIcon={<Search className="w-4 h-4 text-slate-400" />}
        />
        <Input
          placeholder="Şehir veya ülke (örn. İstanbul, Ankara, Uzaktan)..."
          value={filters.location}
          onChange={(e) => handleInputChange('location', e.target.value)}
          leftIcon={<MapPin className="w-4 h-4 text-slate-400" />}
        />
      </div>

      {/* Secondary Row: Select Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
        <Select
          value={filters.workType}
          onChange={(e) => handleInputChange('workType', e.target.value)}
          options={[
            { label: 'Çalışma Şekli (Tümü)', value: '' },
            { label: 'Uzaktan (Remote)', value: 'Uzaktan' },
            { label: 'Hibrit', value: 'Hibrit' },
            { label: 'Ofisten', value: 'Ofisten' }
          ]}
        />

        <Select
          value={filters.jobType}
          onChange={(e) => handleInputChange('jobType', e.target.value)}
          options={[
            { label: 'İş Türü (Tümü)', value: '' },
            { label: 'Tam Zamanlı', value: 'Tam Zamanlı' },
            { label: 'Yarı Zamanlı', value: 'Yarı Zamanlı' },
            { label: 'Kontratlı', value: 'Kontratlı' },
            { label: 'Staj', value: 'Staj' }
          ]}
        />

        <Select
          value={filters.experienceLevel}
          onChange={(e) => handleInputChange('experienceLevel', e.target.value)}
          options={[
            { label: 'Deneyim Seviyesi (Tümü)', value: '' },
            { label: 'Junior (0-2 Yıl)', value: 'Junior (0-2 Yıl)' },
            { label: 'Mid Level (2-5 Yıl)', value: 'Mid Level (2-5 Yıl)' },
            { label: 'Senior (5+ Yıl)', value: 'Senior (5+ Yıl)' },
            { label: 'Lead / Executive', value: 'Lead / Executive' }
          ]}
        />
      </div>
    </div>
  );
};
