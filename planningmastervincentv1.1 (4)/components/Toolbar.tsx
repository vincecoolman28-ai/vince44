
import React, { useState } from 'react';
import { 
  ChevronLeft, ChevronRight, Printer, Sparkles, Loader2, Image as ImageIcon, 
  UserPlus, UserMinus, Cloud, CloudOff, Save, Mic, MicOff, Key, FileText, 
  Info, FolderInput, FolderOutput, Wand2, AlertTriangle, Eye, EyeOff
} from 'lucide-react';
import { cn } from '../utils';

interface ToolbarProps {
  currentDate: Date;
  syncStatus: 'synced' | 'syncing' | 'error' | 'offline';
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onReset: () => void;
  onAutoFill: () => void;
  onAddEmployee: () => void;
  onManageStaff: () => void;
  onBulkAction: () => void;
  onPrint: (format: string) => void;
  onExportImage: () => void;
  onSave: () => void;
  onImport: () => void;
  onOpenHelp: () => void;
  onCloudSave: () => void;
  onCloudLoad: () => void;
  onToggleVoice: () => void;
  isVoiceActive: boolean;
  isGenerating?: boolean;
  isExporting?: boolean;
  isPrivacyMode: boolean;
  onTogglePrivacy: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({ 
  currentDate, syncStatus, onPrevMonth, onNextMonth, onAutoFill, onAddEmployee, 
  onPrint, onExportImage, onCloudSave, onToggleVoice, onSave, onImport,
  isVoiceActive, isGenerating = false, isExporting = false,
  isPrivacyMode, onTogglePrivacy
}) => {
  const [selectedFormat, setSelectedFormat] = useState('A4');

  return (
    <nav className="no-print sticky top-0 z-[9999] flex flex-col xl:flex-row items-center justify-between bg-white px-6 py-3 border-b-4 border-slate-900 shadow-2xl gap-4 pointer-events-auto">
      {/* SECTION GAUCHE : LOGO ET DATE */}
      <div className="flex items-center gap-6">
        <h1 className="text-xl font-black text-slate-900 tracking-tighter uppercase italic shrink-0">
          PlanningMaster<span className="text-red-600 text-[10px] ml-1 lowercase not-italic align-top">vincentV1.1</span>
        </h1>

        <div className="flex items-center bg-slate-100 rounded-xl p-1 border-2 border-slate-200 shadow-inner">
          <button onClick={onPrevMonth} className="p-2 hover:bg-white rounded-lg transition-all active:scale-75 cursor-pointer">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="px-4 text-[10px] font-black text-slate-700 uppercase tracking-widest w-36 text-center select-none">
            {currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </div>
          <button onClick={onNextMonth} className="p-2 hover:bg-white rounded-lg transition-all active:scale-75 cursor-pointer">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* INDICATEUR CLOUD SYNC COLORÉ */}
        <div className="flex items-center gap-2">
          <div className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all duration-500 shadow-sm",
            syncStatus === 'synced' ? "bg-emerald-50 border-emerald-200 text-emerald-700" :
            syncStatus === 'syncing' ? "bg-indigo-600 border-indigo-700 text-white animate-pulse" :
            syncStatus === 'error' ? "bg-rose-50 border-rose-200 text-rose-700" :
            "bg-slate-50 border-slate-200 text-slate-400"
          )}>
            {syncStatus === 'synced' ? (
              <Cloud className="w-3.5 h-3.5" />
            ) : syncStatus === 'syncing' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : syncStatus === 'error' ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <CloudOff className="w-3.5 h-3.5" />
            )}
            <span className="text-[9px] font-black uppercase tracking-tight">
              {syncStatus === 'syncing' ? 'Sauvegarde...' : 
               syncStatus === 'error' ? 'Erreur' : 
               syncStatus === 'synced' ? 'Cloud OK' : 'Déconnecté'}
            </span>
          </div>
        </div>
      </div>

      {/* SECTION DROITE : ACTIONS */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {/* MODE DISCRET */}
        <button 
          onClick={onTogglePrivacy}
          className={cn(
            "cursor-pointer flex items-center gap-2 px-4 py-2 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest shadow-lg border-2",
            isPrivacyMode 
              ? "bg-rose-600 border-rose-700 text-white" 
              : "bg-white border-slate-900 text-slate-900 hover:bg-slate-50"
          )}
          title={isPrivacyMode ? "Désactiver le mode discret" : "Activer le mode discret"}
        >
          {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          <span>Discret</span>
        </button>

        {/* ASSISTANT VOCAL */}
        <button 
          onClick={onToggleVoice}
          className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest shadow-lg ${
            isVoiceActive ? 'bg-indigo-600 text-white animate-pulse' : 'bg-white border-2 border-indigo-600 text-indigo-600'
          }`}
        >
          {isVoiceActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          <span>Assistant</span>
        </button>

        <div className="h-8 w-px bg-slate-200 mx-1 hidden xl:block"></div>
        <button onClick={onAddEmployee} className="cursor-pointer px-4 py-2 bg-white border-2 border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white rounded-xl text-[10px] font-black uppercase active:scale-95 transition-all">
          <span className="flex items-center gap-2"><UserPlus className="w-4 h-4" /> Équipe</span>
        </button>

        <button 
          onClick={onAutoFill} 
          disabled={isGenerating} 
          className="cursor-pointer px-4 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2"
        >
          <Wand2 className="w-4 h-4" />
          <span>Auto</span>
        </button>

        <div className="h-8 w-px bg-slate-200 mx-1 hidden xl:block"></div>
        <div className="flex items-center bg-red-50 rounded-xl border-2 border-red-600 overflow-hidden shadow-lg">
          <select 
            value={selectedFormat}
            onChange={(e) => setSelectedFormat(e.target.value)}
            className="bg-transparent text-red-700 font-black text-[10px] px-2 outline-none cursor-pointer hover:bg-red-100 transition-colors h-10 border-r border-red-200 appearance-none text-center min-w-[50px]"
          >
            <option value="A4">A4</option>
            <option value="A3">A3</option>
          </select>
          <button 
            onClick={() => onPrint(selectedFormat)}
            className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-[11px] font-black uppercase tracking-tighter active:bg-red-700 transition-all h-10"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimer</span>
          </button>
        </div>

        <div className="h-8 w-px bg-slate-200 mx-1 hidden xl:block"></div>
        <div className="flex items-center gap-1">
          <button onClick={onImport} className="p-2.5 bg-slate-800 text-white rounded-xl hover:bg-slate-700 active:scale-90 transition-all">
            <FolderInput className="w-4 h-4" />
          </button>
          <button onClick={onSave} className="p-2.5 bg-slate-800 text-white rounded-xl hover:bg-slate-700 active:scale-90 transition-all">
            <FolderOutput className="w-4 h-4" />
          </button>
          <button onClick={onExportImage} disabled={isExporting} className="p-2.5 bg-emerald-600 text-white rounded-xl active:scale-90 transition-all">
            <ImageIcon className="w-4 h-4" />
          </button>
        </div>

        {/* BOUTON SAUVER */}
        <button 
          onClick={onCloudSave} 
          disabled={syncStatus === 'syncing'}
          className={cn(
            "cursor-pointer flex items-center gap-2 px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl transition-all active:scale-95 h-10",
            syncStatus === 'syncing' ? "bg-indigo-600 text-white animate-pulse" : 
            syncStatus === 'error' ? "bg-rose-600 text-white" : "bg-slate-900 text-white hover:bg-indigo-600"
          )}
        >
          {syncStatus === 'syncing' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{syncStatus === 'syncing' ? 'En cours...' : 'Sauver'}</span>
        </button>
      </div>
    </nav>
  );
};
