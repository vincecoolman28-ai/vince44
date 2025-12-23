
import React from 'react';

const LegendItem = ({ colorClass, label }: { colorClass: string, label: string }) => (
  <div className="flex items-center gap-2 border border-slate-200 px-3 py-1.5 rounded bg-white shadow-sm">
    <div className={`w-5 h-5 rounded-sm border border-slate-400 ${colorClass}`}></div>
    <span className="text-[10px] font-black uppercase tracking-widest text-slate-800 whitespace-nowrap">{label}</span>
  </div>
);

export const Legend: React.FC = () => {
  return (
    <div className="w-full flex flex-wrap justify-start items-center gap-3 py-4 mb-4 border-y border-slate-200 bg-slate-50/50 px-2">
      <LegendItem colorClass="bg-[#06b6d4]" label="Ouverture" />
      <LegendItem colorClass="bg-[#d946ef]" label="Fermeture" />
      <LegendItem colorClass="bg-[#22c55e]" label="Congés" />
      <LegendItem colorClass="bg-[#facc15]" label="J. Supp" />
      <LegendItem colorClass="bg-[#dc2626]" label="Absence / Mal" />
      <LegendItem colorClass="bg-[#ea580c]" label="Repos" />
      <LegendItem colorClass="bg-[#bae6fd]" label="Férié" />
    </div>
  );
};
