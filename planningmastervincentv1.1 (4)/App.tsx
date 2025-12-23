
import { 
  CheckCircle, Sparkles, Image as ImageIcon, X, UserPlus, 
  Loader2, User, CloudOff, AlertTriangle, 
  Save, ChevronLeft, Mic, MicOff, Waves, Printer,
  FolderInput, FolderOutput, Wand2, Eye, EyeOff, ShieldAlert
} from 'lucide-react';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { toJpeg } from 'html-to-image';
import { ScheduleGrid } from './components/ScheduleGrid';
import { Toolbar } from './components/Toolbar';
import { Legend } from './components/Legend';
import { INITIAL_EMPLOYEES, INITIAL_SHIFTS } from './constants';
import { Employee, ShiftData } from './types';
import { generateMockSchedule, cn } from './utils';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { GoogleGenAI, Modality, Type, LiveServerMessage, FunctionDeclaration } from '@google/genai';

declare var process: {
  env: {
    API_KEY: string;
  }
};

const API_KEY = process.env.API_KEY;

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
  }
  return buffer;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  isPartial?: boolean;
}

function App() {
  const [currentDate, setCurrentDate] = useState(new Date(2025, 11, 1)); 
  const [employees, setEmployees] = useState<Employee[]>(INITIAL_EMPLOYEES);
  const [shifts, setShifts] = useState<ShiftData>(INITIAL_SHIFTS);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'error' | 'offline'>(isSupabaseConfigured ? 'synced' : 'offline');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newEmpForm, setNewEmpForm] = useState({ firstName: '', lastName: '', contract: '7+(15+20)' });
  const [isExporting, setIsExporting] = useState(false);
  const [showSaveFeedback, setShowSaveFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("Sauvegarde Réussie");
  const [isPrivacyMode, setIsPrivacyMode] = useState(false);
  
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceMessages, setVoiceMessages] = useState<ChatMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  
  const liveSessionRef = useRef<any>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [voiceMessages]);

  useEffect(() => {
    const savedE = localStorage.getItem('planning_employees_v3');
    const savedS = localStorage.getItem('planning_data_v3');
    if (savedE) setEmployees(JSON.parse(savedE));
    if (savedS) setShifts(JSON.parse(savedS));
  }, []);

  useEffect(() => {
    localStorage.setItem('planning_data_v3', JSON.stringify(shifts));
    localStorage.setItem('planning_employees_v3', JSON.stringify(employees));
  }, [employees, shifts]);

  const handleCloudSave = async () => {
    if (!isSupabaseConfigured) return;
    setSyncStatus('syncing');
    try {
      const { error } = await supabase.from('plannings').insert({ 
        id: Math.floor(Date.now() / 1000), 
        data: { employees, shifts, month: currentDate.toLocaleDateString('fr-FR', { month: 'long' }), year: currentDate.getFullYear() } 
      });
      if (error) throw error;
      setSyncStatus('synced');
      setFeedbackMessage("Planning sauvegardé !");
      if (!isPrivacyMode) { setShowSaveFeedback(true); setTimeout(() => setShowSaveFeedback(false), 2000); }
    } catch (err: any) {
      setSyncStatus('error');
      setFeedbackMessage(err?.message || "Erreur de connexion");
      setShowSaveFeedback(true);
      setTimeout(() => setShowSaveFeedback(false), 5000);
    }
  };

  const stopVoice = useCallback(() => {
    if (liveSessionRef.current) { try { liveSessionRef.current.close(); } catch (e) {} liveSessionRef.current = null; }
    [inputAudioContextRef, outputAudioContextRef].forEach(ref => {
      if (ref.current && ref.current.state !== 'closed') ref.current.close().catch(() => {});
      ref.current = null;
    });
    setIsVoiceActive(false);
  }, []);

  const startVoice = async () => {
    if (!API_KEY) {
      setFeedbackMessage("Clé API manquante");
      setShowSaveFeedback(true);
      setTimeout(() => setShowSaveFeedback(false), 3000);
      return;
    }

    setVoiceMessages([{ role: 'assistant', text: "Bonjour ! Comment puis-je vous aider sur le planning ?" }]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const ai = new GoogleGenAI({ apiKey: API_KEY });
      let nextStartTime = 0;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: 'Tu es l\'assistant de PlanningMaster. Liste des employés: ' + employees.map(e => e.firstName).join(', ') + '.',
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setIsVoiceActive(true);
            const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              if (inputAudioContextRef.current?.state === 'closed') return;
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) int16[i] = inputData[i] * 32768;
              const pcmBlob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
              sessionPromise.then(s => s.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            if (msg.serverContent?.inputTranscription) {
              const text = msg.serverContent.inputTranscription.text;
              setVoiceMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === 'user' && last.isPartial) return [...prev.slice(0, -1), { role: 'user', text, isPartial: true }];
                return [...prev, { role: 'user', text, isPartial: true }];
              });
            }
            if (msg.serverContent?.outputTranscription) {
              const text = msg.serverContent.outputTranscription.text;
              setVoiceMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === 'assistant' && last.isPartial) return [...prev.slice(0, -1), { role: 'assistant', text, isPartial: true }];
                return [...prev, { role: 'assistant', text, isPartial: true }];
              });
            }
            if (msg.serverContent?.turnComplete) setVoiceMessages(prev => prev.map(m => ({ ...m, isPartial: false })));
            
            const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData && outputAudioContextRef.current) {
              const outCtx = outputAudioContextRef.current;
              nextStartTime = Math.max(nextStartTime, outCtx.currentTime);
              const buffer = await decodeAudioData(decode(audioData), outCtx, 24000, 1);
              const source = outCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outCtx.destination);
              source.start(nextStartTime);
              nextStartTime += buffer.duration;
            }
          },
          onclose: () => stopVoice(),
          onerror: () => stopVoice()
        }
      });
      liveSessionRef.current = await sessionPromise;
    } catch (err) {
      stopVoice();
    }
  };

  const handlePrevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const handleNextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  return (
    <div className="app-container flex flex-col h-screen overflow-hidden bg-slate-100 font-sans text-slate-900 antialiased print:h-auto print:overflow-visible">
      <input type="file" ref={fileInputRef} onChange={(e) => {
        const file = e.target.files?.[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => { try { const json = JSON.parse(ev.target?.result as string); setEmployees(json.employees); setShifts(json.shifts); } catch { alert("Erreur import."); } };
        reader.readAsText(file);
      }} accept=".json" className="hidden" />
      
      {/* BARRE D'OUTILS */}
      {!isPrivacyMode && (
        <Toolbar 
          currentDate={currentDate} syncStatus={syncStatus} onPrevMonth={handlePrevMonth} onNextMonth={handleNextMonth} 
          onReset={() => { if(confirm("Effacer tout ?")) setShifts({}); }} onAutoFill={() => setShifts(prev => ({ ...prev, ...generateMockSchedule(currentDate.getFullYear(), currentDate.getMonth(), employees) }))}
          onAddEmployee={() => setIsAddModalOpen(true)} onManageStaff={() => {}} onBulkAction={() => {}} onOpenHelp={() => {}}
          onCloudSave={handleCloudSave} onCloudLoad={() => {}} isExporting={isExporting} onPrint={(f) => (window as any).forcePrint ? (window as any).forcePrint(f) : window.print()} onExportImage={handleExportImage} 
          onSave={() => { const s = JSON.stringify({ shifts, employees }); const l = document.createElement('a'); l.href = 'data:application/json;charset=utf-8,'+ encodeURIComponent(s); l.download = `Backup.json`; l.click(); }}
          onImport={() => fileInputRef.current?.click()} onToggleVoice={() => isVoiceActive ? stopVoice() : startVoice()} isVoiceActive={isVoiceActive}
          isPrivacyMode={isPrivacyMode} onTogglePrivacy={() => setIsPrivacyMode(!isPrivacyMode)}
        />
      )}

      {/* BANNIÈRE MODE DISCRET */}
      {isPrivacyMode && (
        <div className="fixed top-0 left-0 right-0 z-[10001] bg-slate-900/90 backdrop-blur-md text-white py-2 px-6 flex items-center justify-between shadow-2xl border-b border-white/10 no-print animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-4">
            <div className="bg-indigo-600 p-1.5 rounded-lg"><ShieldAlert className="w-4 h-4 text-white" /></div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest block leading-none mb-0.5 text-indigo-400">Mode Discret Actif</span>
              <span className="text-[9px] font-bold opacity-60 uppercase">Données personnelles et horaires sensibles masqués</span>
            </div>
          </div>
          <button 
            onClick={() => setIsPrivacyMode(false)}
            className="flex items-center gap-2 bg-white text-slate-900 px-5 py-1.5 rounded-full text-[10px] font-black uppercase hover:bg-indigo-50 transition-all hover:scale-105 active:scale-95 shadow-lg"
          >
            <Eye className="w-3 h-3" /> Quitter
          </button>
        </div>
      )}

      <main className={cn(
        "flex-1 overflow-hidden flex flex-col relative z-10 transition-all duration-1000",
        isPrivacyMode ? "p-0 pt-16 bg-white" : "p-4"
      )}>
        {/* ASSISTANT VOCAL */}
        {isVoiceActive && !isPrivacyMode && (
          <div className="fixed bottom-24 right-8 z-[200] w-[400px] flex flex-col gap-3 pointer-events-none no-print">
            <div className="overflow-y-auto space-y-4 p-6 bg-slate-900/95 backdrop-blur-2xl rounded-[2.5rem] pointer-events-auto shadow-[0_40px_80px_-15px_rgba(0,0,0,0.6)] border-4 border-indigo-500/20 max-h-[60vh] custom-scrollbar">
              {voiceMessages.map((msg, i) => (
                <div key={i} className={cn("animate-in slide-in-from-bottom-2 duration-300 flex flex-col", msg.role === 'user' ? "items-end pl-8" : "items-start pr-8")}>
                  <div className={cn("p-4 rounded-3xl shadow-lg border", msg.role === 'user' ? "bg-white/10 border-white/5 text-white" : "bg-indigo-600 border-indigo-400 text-white")}>
                    <p className="text-[13px] font-bold leading-relaxed">{msg.text}{msg.isPartial && <span className="inline-block w-1 h-1 ml-1 bg-white rounded-full animate-pulse" />}</p>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="flex justify-end pr-4"><button onClick={stopVoice} className="bg-indigo-600 p-5 rounded-full shadow-2xl border-4 border-white animate-pulse pointer-events-auto hover:scale-110 active:scale-90 transition-all"><Waves className="w-8 h-8 text-white" /></button></div>
          </div>
        )}

        <div ref={exportRef} id="printable-content" className={cn(
          "flex-1 flex flex-col bg-white rounded-2xl border border-slate-300 shadow-xl overflow-hidden print:p-0 print:border-none print:shadow-none transition-all duration-1000",
          isPrivacyMode ? "rounded-none border-none shadow-none p-12 max-w-[1400px] mx-auto" : "p-8"
        )}>
          <div className="flex justify-between items-end mb-6 border-b-8 border-slate-900 pb-6">
            <div className="space-y-2">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">Tableau de Service {syncStatus === 'synced' && <CheckCircle className="w-3 h-3 text-emerald-500" />}</div>
              <h1 className="text-6xl font-black uppercase tracking-tighter text-slate-900 leading-none">
                {currentDate.toLocaleDateString('fr-FR', { month: 'long' })} <span className="text-indigo-600 ml-4">{currentDate.getFullYear()}</span>
              </h1>
            </div>
          </div>
          <Legend />
          <div className="flex-1 overflow-auto">
            <ScheduleGrid 
              currentDate={currentDate} employees={employees} shifts={shifts} onShiftChange={(dk, id, val) => setShifts(prev => ({ ...prev, [dk]: { ...(prev[dk] || {}), [id]: val } }))} 
              onMultiShiftChange={(ups) => setShifts(prev => { const n = { ...prev }; ups.forEach(({ dateKey, empId, value }) => { if (!n[dateKey]) n[dateKey] = {}; n[dateKey][empId] = value; }); return n; })}
              onMultiCopy={() => {}} onMultiPaste={() => {}} onCopyDay={() => {}} onPasteDay={() => {}} onCopyEmployee={() => {}} onPasteEmployee={() => {}}
              onRemoveEmployee={(id) => setEmployees(p => p.filter(e => e.id !== id))} onClearDay={() => {}} 
              hasClipboardDay={false} hasClipboardEmployee={false} hasMultiClipboard={false} isPrivacyMode={isPrivacyMode}
            />
          </div>
        </div>
      </main>

      {showSaveFeedback && (
        <div className={cn("fixed bottom-10 left-1/2 -translate-x-1/2 px-8 py-4 rounded-full shadow-2xl flex items-center space-x-4 z-[1000] animate-in slide-in-from-bottom-4 transition-all", feedbackMessage.includes("Erreur") ? "bg-rose-600 text-white" : "bg-slate-900 text-white")}>
          <CheckCircle className="w-5 h-5 text-emerald-400" /> <span className="font-bold uppercase tracking-widest text-[10px]">{feedbackMessage}</span>
        </div>
      )}

      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/80 z-[200] flex items-center justify-center p-4" onClick={() => setIsAddModalOpen(false)}>
          <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl border-4 border-slate-900" onClick={e => e.stopPropagation()}>
             <h3 className="font-black uppercase text-xl mb-6">Ajouter à l'équipe</h3>
             <form onSubmit={(e) => { e.preventDefault(); if (!newEmpForm.firstName) return; setEmployees(p => [...p, { id: Date.now().toString(), ...newEmpForm, category: 'green' }]); setIsAddModalOpen(false); }} className="space-y-4">
               <input required placeholder="Prénom" className="w-full p-4 border-2 border-slate-100 rounded-xl font-bold uppercase" value={newEmpForm.firstName} onChange={e => setNewEmpForm({...newEmpForm, firstName: e.target.value})} />
               <button type="submit" className="w-full p-5 bg-slate-900 text-white rounded-xl font-black uppercase hover:bg-indigo-600 transition-all shadow-lg active:scale-95">Valider</button>
             </form>
          </div>
        </div>
      )}
    </div>
  );

  async function handleExportImage() {
    const el = exportRef.current; if (!el) return;
    setIsExporting(true);
    try { const dataUrl = await toJpeg(el, { quality: 1, backgroundColor: '#ffffff', pixelRatio: 2 }); const link = document.createElement('a'); link.download = 'Planning.jpg'; link.href = dataUrl; link.click(); } 
    finally { setIsExporting(false); }
  }
}

export default App;
