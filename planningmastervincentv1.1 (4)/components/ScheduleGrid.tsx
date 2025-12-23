
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Copy, ClipboardPaste, X, Trash2, UserX, MousePointer2 } from 'lucide-react';
import { Employee, ShiftData } from '../types';
import { formatDateKey, getDayNameFR, getDaysInMonth, getShiftStyle, isFrenchHoliday, calculateShiftHours, cn } from '../utils';

interface ScheduleGridProps {
  currentDate: Date;
  employees: Employee[];
  shifts: ShiftData;
  onShiftChange: (dateKey: string, empId: string, value: string) => void;
  onMultiShiftChange: (updates: { dateKey: string, empId: string, value: string }[]) => void;
  onMultiCopy: (selectedCells: { dateKey: string, empId: string }[]) => void;
  onMultiPaste: (targetStart: { dateKey: string, empId: string }) => void;
  onCopyDay: (dateKey: string) => void;
  onPasteDay: (dateKey: string) => void;
  onCopyEmployee: (empId: string) => void;
  onPasteEmployee: (empId: string) => void;
  onRemoveEmployee: (empId: string) => void;
  onClearDay: (dateKey: string) => void;
  hasClipboardDay: boolean;
  hasClipboardEmployee: boolean;
  hasMultiClipboard: boolean;
  isPrivacyMode?: boolean;
}

const QUICK_OPTIONS = ["7H-18H", "9H-20H", "8H-19H", "9H-17H", "11H-18H", "10H-18H", "9H-12H30", "Repos", "MAL", "Congés", "J. Supp", "Ferie"];

const getHeaderColor = (emp: Employee) => {
  switch (emp.category) {
    case 'red': return 'bg-rose-600 border-rose-700';
    case 'blue': return 'bg-sky-600 border-sky-700';
    case 'green': return 'bg-emerald-600 border-emerald-700';
    default: return 'bg-slate-600 border-slate-700';
  }
};

export const ScheduleGrid: React.FC<ScheduleGridProps> = ({ 
  currentDate, employees, shifts, onShiftChange, onMultiShiftChange,
  onMultiCopy, onMultiPaste,
  onCopyDay, onPasteDay, onCopyEmployee, onPasteEmployee, onRemoveEmployee, onClearDay,
  hasClipboardDay, hasClipboardEmployee, hasMultiClipboard,
  isPrivacyMode = false
}) => {
  const [activeCell, setActiveCell] = useState<{ dateKey: string, empId: string } | null>(null);
  const [selectedCells, setSelectedCells] = useState<{ dateKey: string, empId: string }[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ dateKey: string, empId: string } | null>(null);
  const [hasMovedDuringDrag, setHasMovedDuringDrag] = useState(false);

  const days = useMemo(() => getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth()), [currentDate]);
  const dateKeys = useMemo(() => days.map(formatDateKey), [days]);
  const employeeIds = useMemo(() => employees.map(e => e.id), [employees]);
  
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (popoverRef.current && !popoverRef.current.contains(target) && !target.closest('.cell-shift')) {
        setActiveCell(null);
      }
      if (!target.closest('td') && !target.closest('.no-print') && !target.closest('th')) {
        setSelectedCells([]);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMouseDown = (dateKey: string, empId: string, e: React.MouseEvent) => {
    if (e.button === 2) {
      e.preventDefault();
      setActiveCell({ dateKey, empId });
      setSelectedCells([{ dateKey, empId }]);
      return;
    }

    setIsDragging(true);
    setDragStart({ dateKey, empId });
    setHasMovedDuringDrag(false);
    
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
      setActiveCell(null);
    }

    if (e.shiftKey && selectedCells.length > 0) {
      const firstSelected = selectedCells[0];
      updateSelectionRange(firstSelected.dateKey, firstSelected.empId, dateKey, empId);
    } else if (e.ctrlKey || e.metaKey) {
      const exists = selectedCells.some(c => c.dateKey === dateKey && c.empId === empId);
      if (exists) {
        setSelectedCells(prev => prev.filter(c => !(c.dateKey === dateKey && c.empId === empId)));
      } else {
        setSelectedCells(prev => [...prev, { dateKey, empId }]);
      }
    } else {
      setSelectedCells([{ dateKey, empId }]);
    }
  };

  const updateSelectionRange = (startDateKey: string, startEmpId: string, endDateKey: string, endEmpId: string) => {
    const startIdxDate = dateKeys.indexOf(startDateKey);
    const endIdxDate = dateKeys.indexOf(endDateKey);
    const startIdxEmp = employeeIds.indexOf(startEmpId);
    const endIdxEmp = employeeIds.indexOf(endEmpId);
    
    if (startIdxDate === -1 || endIdxDate === -1 || startIdxEmp === -1 || endIdxEmp === -1) return;

    const minDate = Math.min(startIdxDate, endIdxDate);
    const maxDate = Math.max(startIdxDate, endIdxDate);
    const minEmp = Math.min(startIdxEmp, endIdxEmp);
    const maxEmp = Math.max(startIdxEmp, endIdxEmp);
    
    const newSelection: { dateKey: string, empId: string }[] = [];
    for (let d = minDate; d <= maxDate; d++) {
      for (let e = minEmp; e <= maxEmp; e++) {
        newSelection.push({ dateKey: dateKeys[d], empId: employeeIds[e] });
      }
    }
    setSelectedCells(newSelection);
  };

  const handleMouseEnter = (dateKey: string, empId: string) => {
    if (!isDragging || !dragStart) return;
    setHasMovedDuringDrag(true);
    updateSelectionRange(dragStart.dateKey, dragStart.empId, dateKey, empId);
  };

  const handleMouseUp = (e: MouseEvent) => {
    if (isDragging && dragStart) {
      if (!hasMovedDuringDrag && selectedCells.length === 1) {
        setActiveCell(selectedCells[0]);
      }
    }
    setIsDragging(false);
  };

  useEffect(() => {
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, [isDragging, dragStart, hasMovedDuringDrag, selectedCells]);

  const selectWholeColumn = (empId: string) => {
    setSelectedCells(dateKeys.map(dk => ({ dateKey: dk, empId })));
    setActiveCell(null);
  };

  const selectWholeRow = (dateKey: string) => {
    setSelectedCells(employees.map(emp => ({ dateKey, empId: emp.id })));
    setActiveCell(null);
  };

  const applyMultiShift = (value: string) => {
    onMultiShiftChange(selectedCells.map(cell => ({ ...cell, value })));
    setSelectedCells([]);
    setActiveCell(null);
  };

  const employeeTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    employees.forEach(emp => {
      let sum = 0;
      dateKeys.forEach(dk => sum += calculateShiftHours(shifts[dk]?.[emp.id] || ''));
      totals[emp.id] = sum;
    });
    return totals;
  }, [employees, dateKeys, shifts]);

  return (
    <div className="w-full h-full overflow-auto relative select-none">
      <table className="min-w-full border-separate border-spacing-0 text-[10px] print:text-[10pt] font-sans border-l-2 border-slate-300">
        <thead className="sticky top-0 z-[60] bg-white">
          <tr className="h-20">
            <th className="sticky left-0 z-[70] bg-slate-200 border-b-2 border-r-2 border-slate-300 p-2 w-[40px] no-print text-center">
               <div className="text-[8px] font-black leading-tight">SEL.</div>
            </th>
            <th className="sticky left-[40px] z-[70] bg-white border-b-2 border-r-2 border-slate-300 p-2 min-w-[120px]">
              <span className="text-[10px] uppercase font-black text-slate-800 tracking-tighter">CALENDRIER</span>
            </th>
            {employees.map(emp => (
              <th key={emp.id} className={cn("group border-b-2 border-r border-slate-300 p-0 min-w-[110px] text-white relative shadow-inner overflow-hidden", getHeaderColor(emp))}>
                <div onClick={() => selectWholeColumn(emp.id)} className="flex flex-col justify-center items-center h-full w-full py-2 cursor-pointer hover:bg-black/20 transition-all">
                  <div className={cn("text-[11px] font-black uppercase tracking-tight leading-none mb-1 transition-all duration-300", isPrivacyMode && "blur-[3px] opacity-40")}>
                    {emp.firstName}
                  </div>
                  <div className={cn("text-[9px] font-bold uppercase tracking-widest opacity-80 leading-none transition-all duration-300", isPrivacyMode && "blur-[3px] opacity-20")}>
                    {emp.lastName}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 p-1 bg-black/30 translate-y-full group-hover:translate-y-0 transition-transform no-print">
                    <button onClick={(e) => { e.stopPropagation(); onCopyEmployee(emp.id); }} className="p-1 hover:bg-white hover:text-indigo-600 rounded"><Copy className="w-3.5 h-3.5" /></button>
                    {hasClipboardEmployee && <button onClick={(e) => { e.stopPropagation(); onPasteEmployee(emp.id); }} className="p-1 hover:bg-white hover:text-emerald-600 rounded animate-pulse"><ClipboardPaste className="w-3.5 h-3.5" /></button>}
                    <button onClick={(e) => { e.stopPropagation(); if(confirm(`Supprimer ${emp.firstName} ?`)) onRemoveEmployee(emp.id); }} className="p-1 hover:bg-red-600 hover:text-white rounded"><UserX className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </th>
            ))}
            <th className="bg-slate-900 text-white border-b-2 p-2 min-w-[50px]"><span className="text-[10px] font-black italic">POSTES</span></th>
          </tr>
        </thead>
        <tbody className="bg-white">
          {days.map((day, dayIdx) => {
            const dateKey = formatDateKey(day);
            const dayName = getDayNameFR(day);
            const isWeekend = dayName.includes('SAMEDI') || dayName.includes('DIMANCHE');
            const isHoliday = isFrenchHoliday(day);
            const isNearBottom = dayIdx > days.length - 10;

            return (
              <tr key={dateKey} className="group h-10 hover:bg-indigo-50/30">
                <td onClick={() => selectWholeRow(dateKey)} className={cn("sticky left-0 z-30 border-r-2 border-b border-slate-300 p-1 no-print text-center cursor-pointer hover:bg-indigo-600 hover:text-white transition-colors h-10", isWeekend ? "bg-slate-700 text-white/50" : "bg-slate-50")}><MousePointer2 className="w-3 h-3 mx-auto" /></td>
                <td onClick={() => selectWholeRow(dateKey)} className={cn("sticky left-[40px] z-30 border-r-2 border-b border-slate-300 px-3 font-black cursor-pointer hover:bg-indigo-50", isHoliday ? "bg-sky-100 text-sky-700" : (isWeekend ? "bg-slate-800 text-white" : "bg-white text-slate-700"))}>
                  <div className="flex justify-between items-center w-full"><span className="text-[8px] opacity-70 uppercase tracking-tighter">{dayName.slice(0, 3)}</span><span className="text-[14px] ml-2 leading-none">{day.getDate()}</span></div>
                </td>
                {employees.map(emp => {
                  const val = shifts[dateKey]?.[emp.id] || '';
                  const displayVal = val || "REPOS";
                  const style = getShiftStyle(displayVal);
                  const active = activeCell?.dateKey === dateKey && activeCell?.empId === emp.id;
                  const isSelected = selectedCells.some(c => c.dateKey === dateKey && c.empId === emp.id);
                  return (
                    <td 
                      key={emp.id}
                      className={cn(
                        "cell-shift border-r border-b border-slate-200 p-0 relative cursor-cell h-10 transition-shadow", 
                        style, 
                        active && "ring-2 ring-indigo-500 z-[100] no-print shadow-lg", 
                        isSelected && !active && "ring-4 ring-indigo-600 ring-inset z-40 bg-indigo-500/20 shadow-inner"
                      )}
                      onMouseDown={(e) => handleMouseDown(dateKey, emp.id, e)}
                      onMouseEnter={() => handleMouseEnter(dateKey, emp.id)}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <div className={cn(
                        "w-full h-full flex items-center justify-center font-black uppercase px-0.5 pointer-events-none transition-all duration-500", 
                        !val && "opacity-80 text-[8px]",
                        isPrivacyMode && "blur-[4px] opacity-20"
                      )}>
                        {displayVal}
                      </div>
                      {active && (
                        <div 
                          ref={popoverRef} 
                          className={cn(
                            "absolute left-0 w-64 bg-white border-2 border-slate-900 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.4)] z-[500] p-4 no-print animate-in fade-in zoom-in duration-150",
                            isNearBottom ? "bottom-full mb-2" : "top-full mt-2"
                          )}
                          onMouseDown={e => e.stopPropagation()}
                        >
                          {!isPrivacyMode && (
                            <input 
                              autoFocus 
                              className="w-full mb-3 p-3 bg-slate-100 rounded-xl text-xs font-black uppercase text-center border-2 border-indigo-500 outline-none text-slate-900 placeholder:text-slate-400 shadow-inner" 
                              placeholder="Saisir poste..."
                              value={val} 
                              onChange={e => onShiftChange(dateKey, emp.id, e.target.value.toUpperCase())} 
                              onKeyDown={e => e.key === 'Enter' && setActiveCell(null)}
                            />
                          )}
                          <div className="grid grid-cols-2 gap-1.5">
                            {QUICK_OPTIONS.map(opt => (
                              <button 
                                key={opt} 
                                className="text-[10px] font-black uppercase p-2.5 bg-slate-50 text-slate-900 border border-slate-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 rounded-lg transition-all active:scale-95 shadow-sm" 
                                onClick={(e) => { e.stopPropagation(); onShiftChange(dateKey, emp.id, opt); setActiveCell(null); }}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </td>
                  );
                })}
                <td className={cn("border-b border-slate-300 text-center font-black text-sm transition-all duration-300", isWeekend ? "bg-slate-800 text-white" : (isHoliday ? "bg-sky-100 text-sky-700" : "bg-slate-100 text-slate-800"), isPrivacyMode && "blur-[3px] opacity-30")}>
                  {(() => {
                    const rowShifts = shifts[dateKey] || {};
                    return employees.filter(e => e.id !== '5' && e.id !== '16' && rowShifts[e.id] && !['REPOS','MAL','CONGÉS','FERIE'].includes(rowShifts[e.id].toUpperCase())).length || '';
                  })()}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 z-50 bg-white">
          <tr className="h-12 border-t-4 border-slate-900">
            <td className="sticky left-0 z-50 bg-slate-900 no-print"></td>
            <td className="sticky left-[40px] z-50 bg-slate-900 text-white px-3 font-black uppercase text-[10px] flex items-center h-full">TOTAL MOIS</td>
            {employees.map(emp => (
              <td key={emp.id} className={cn("border-r bg-indigo-50 text-center font-black text-indigo-900 text-[12px] transition-all duration-500", isPrivacyMode && "blur-[3px] opacity-30")}>
                {(employeeTotals[emp.id] || 0).toLocaleString()}h
              </td>
            ))}
            <td className={cn("bg-slate-900 text-white text-center font-black text-[12px] transition-all duration-500", isPrivacyMode && "blur-[3px] opacity-30")}>
              {Object.values(employeeTotals).reduce((a: number, b: number) => a + b, 0).toLocaleString()}h
            </td>
          </tr>
        </tfoot>
      </table>

      {!isPrivacyMode && selectedCells.length > 0 && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-slate-900 text-white rounded-2xl shadow-2xl p-2 flex items-center gap-3 border-2 border-indigo-500 z-[1000] no-print animate-in slide-in-from-bottom-5">
          <div className="px-4 border-r border-white/20">
            <span className="text-[14px] font-black text-indigo-400">{selectedCells.length}</span> 
            <span className="text-[8px] uppercase font-black block leading-tight">SÉLECTION</span>
          </div>
          <div className="flex gap-2 border-r border-white/20 pr-2">
            <button onClick={() => onMultiCopy(selectedCells)} className="flex flex-col items-center gap-1 p-2 bg-indigo-600/20 hover:bg-indigo-600 rounded-xl transition-all"><Copy className="w-5 h-5" /><span className="text-[8px] font-black">COPIER</span></button>
            {hasMultiClipboard && <button onClick={() => onMultiPaste(selectedCells[0])} className="flex flex-col items-center gap-1 p-2 bg-emerald-600/20 hover:bg-emerald-600 rounded-xl transition-all animate-pulse"><ClipboardPaste className="w-5 h-5" /><span className="text-[8px] font-black">COLLER</span></button>}
          </div>
          <div className="flex gap-1 overflow-x-auto max-w-[300px] no-scrollbar">
            {QUICK_OPTIONS.slice(0, 8).map(opt => <button key={opt} onClick={() => applyMultiShift(opt)} className="px-3 py-1.5 bg-white/10 hover:bg-indigo-600 rounded-lg text-[10px] font-black uppercase whitespace-nowrap">{opt}</button>)}
          </div>
          <button onClick={() => setSelectedCells([])} className="p-2 ml-2 hover:bg-red-500 rounded-lg text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>
      )}
    </div>
  );
};
