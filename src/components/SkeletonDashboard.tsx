import React from 'react';

export const SkeletonDashboard: React.FC = () => {
  return (
    <div
      className="min-h-screen bg-gradient-to-b from-[#021551] via-[#061A5E] to-[#091E6D] text-white p-4 md:p-8"
      aria-busy="true"
      aria-label="Carregando dados da área de trabalho"
    >
      <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
        {/* Top bar skeleton */}
        <div className="flex items-center justify-between gap-4 py-2">
          <div className="h-10 w-44 rounded-2xl bg-[#1E2150]/80 border border-white/10" />
          <div className="flex items-center gap-3">
            <div className="h-9 w-24 rounded-2xl bg-[#1E2150]/80 border border-white/10" />
            <div className="h-10 w-10 rounded-full bg-[#1E2150]/80 border border-white/10" />
          </div>
        </div>

        {/* Month bar skeleton */}
        <div className="h-14 w-full rounded-2xl bg-[#1E2150]/70 border border-white/10" />

        {/* Summary cards skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-28 rounded-3xl bg-[#1E2150]/80 border border-white/10" />
          <div className="h-28 rounded-3xl bg-[#1E2150]/80 border border-white/10" />
          <div className="h-28 rounded-3xl bg-[#1E2150]/80 border border-white/10" />
        </div>

        {/* Main grid skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            <div className="h-12 rounded-2xl bg-[#1E2150]/70 border border-white/10" />
            <div className="h-20 rounded-2xl bg-[#1E2150]/80 border border-white/10" />
            <div className="h-20 rounded-2xl bg-[#1E2150]/80 border border-white/10" />
            <div className="h-20 rounded-2xl bg-[#1E2150]/80 border border-white/10" />
          </div>
          <div className="lg:col-span-5 space-y-4">
            <div className="h-56 rounded-3xl bg-[#1E2150]/80 border border-white/10" />
            <div className="h-48 rounded-3xl bg-[#1E2150]/80 border border-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
};
