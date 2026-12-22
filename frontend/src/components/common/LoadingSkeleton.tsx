import React from 'react';

export const CardSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm animate-pulse">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-200"></div>
          <div>
            <div className="h-5 w-40 bg-slate-200 rounded mb-2"></div>
            <div className="h-4 w-24 bg-slate-200 rounded"></div>
          </div>
        </div>
        <div className="h-6 w-20 bg-slate-200 rounded-full"></div>
      </div>
      <div className="h-4 w-full bg-slate-200 rounded mb-3"></div>
      <div className="h-4 w-3/4 bg-slate-200 rounded mb-6"></div>
      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
        <div className="h-4 w-28 bg-slate-200 rounded"></div>
        <div className="h-9 w-24 bg-slate-200 rounded-xl"></div>
      </div>
    </div>
  );
};

export const TableSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 animate-pulse">
      <div className="h-6 w-48 bg-slate-200 rounded mb-6"></div>
      <div className="space-y-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="flex items-center justify-between py-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-200"></div>
              <div>
                <div className="h-4 w-32 bg-slate-200 rounded mb-1"></div>
                <div className="h-3 w-20 bg-slate-200 rounded"></div>
              </div>
            </div>
            <div className="h-6 w-20 bg-slate-200 rounded-full"></div>
          </div>
        ))}
      </div>
    </div>
  );
};
