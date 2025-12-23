
import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Employee, ShiftData } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const getDaysInMonth = (year: number, month: number): Date[] => {
  const date = new Date(year, month, 1);
  const days: Date[] = [];
  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
};

export const formatDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getDayNameFR = (date: Date): string => {
  const options: Intl.DateTimeFormatOptions = { weekday: 'long' };
  return date.toLocaleDateString('fr-FR', options).toUpperCase();
};

export const isFrenchHoliday = (date: Date): boolean => {
  const month = date.getMonth();
  const day = date.getDate();

  if (month === 0 && day === 1) return true; // 1er Janvier
  if (month === 4 && day === 1) return true; // 1er Mai
  if (month === 4 && day === 8) return true; // 8 Mai
  if (month === 6 && day === 14) return true; // 14 Juillet
  if (month === 7 && day === 15) return true; // 15 Août
  if (month === 10 && day === 1) return true; // Toussaint
  if (month === 10 && day === 11) return true; // Armistice
  if (month === 11 && day === 25) return true; // Noël
  
  return false;
};

export const calculateShiftHours = (shift: string): number => {
  if (!shift) return 0;
  const s = shift.toUpperCase().trim();
  if (!s.includes('-')) return 0;
  const parts = s.split('-');
  if (parts.length !== 2) return 0;
  const parseTime = (timeStr: string): number => {
    const match = timeStr.match(/(\d+)H(\d*)/);
    if (!match) return 0;
    const hours = parseInt(match[1], 10);
    const minutes = match[2] ? parseInt(match[2], 10) : 0;
    return hours + minutes / 60;
  };
  const start = parseTime(parts[0]);
  const end = parseTime(parts[1]);
  if (end < start) return (24 - start) + end; 
  return end - start;
};

export const getShiftStyle = (value: string) => {
  const v = (value || 'REPOS').toUpperCase();
  if (v.includes('MAL') || v === 'ABSENCE') return 'bg-[#dc2626] text-white font-black';
  if (v.includes('CONG')) return 'bg-[#22c55e] text-white font-black';
  if (v.includes('REPOS')) return 'bg-[#ea580c] text-white font-black';
  if (v.includes('FERIE')) return 'bg-[#bae6fd] text-[#0369a1] font-black border-2 border-[#7dd3fc]';
  if (v.includes('J. SUPP') || v === '8H30-19H30') return 'bg-[#facc15] text-[#1e293b] font-black border-2 border-[#eab308]';
  if (v.startsWith('7H') || v.includes('07H')) return 'bg-[#06b6d4] text-white font-black';
  if (v.includes('9H-20H')) return 'bg-[#d946ef] text-white font-black';
  if (v.includes('8H-19H')) return 'bg-white text-slate-900 border-2 border-slate-400 font-black';
  if (v.includes('9H-17H') || v.includes('11H-18H') || v.includes('10H-18H') || v.includes('9H-12H30') || v.includes('8H-16H')) {
    return 'bg-green-50 text-green-800 border border-green-200 font-bold';
  }
  return 'bg-white text-slate-900';
};

export const generateMockSchedule = (year: number, month: number, employees: Employee[]): ShiftData => {
  const days = getDaysInMonth(year, month);
  const schedule: ShiftData = {};
  
  const referenceDate = new Date(2025, 11, 1); 
  const msInDay = 24 * 60 * 60 * 1000;

  days.forEach((day) => {
    const dateKey = formatDateKey(day);
    const dayName = getDayNameFR(day);
    const isHoliday = isFrenchHoliday(day);
    const isWeekend = dayName.includes('SAMEDI') || dayName.includes('DIMANCHE');
    const isRestrictedDay = isWeekend || isHoliday;
    const diffInDays = Math.round((day.getTime() - referenceDate.getTime()) / msInDay);
    const weekNumFromRef = Math.floor(diffInDays / 7);
    const isEvenWeek = weekNumFromRef % 2 === 0;

    schedule[dateKey] = {};

    const trioWorks = isEvenWeek 
      ? (dayName !== "MERCREDI" && dayName !== "JEUDI")
      : (dayName === "MERCREDI" || dayName === "JEUDI");

    const vacataireIds = ["7", "8", "9", "10"];
    const v1Idx = Math.abs(diffInDays % 4);
    const v2Idx = Math.abs((diffInDays + 1) % 4);
    const vacatairesNeeded = [vacataireIds[v1Idx], vacataireIds[v2Idx]];

    employees.forEach((emp, empIdx) => {
      // Default to REPOS
      let shiftValue = "REPOS";

      if (emp.id === "4" || emp.id === "11" || emp.id === "15") {
        shiftValue = "MAL";
      } else {
        const non10hIds = ["5", "12", "13", "14", "16"];
        if (non10hIds.includes(emp.id) || empIdx >= 10) {
          if (isRestrictedDay) {
            shiftValue = isHoliday ? "FERIE" : "REPOS";
          } else {
            if (emp.id === "13") shiftValue = (dayName === "MERCREDI") ? "REPOS" : "9H-17H";
            else if (emp.id === "14") {
              const works = (dayName === "LUNDI" || dayName === "MARDI") || (isEvenWeek && dayName === "MERCREDI");
              shiftValue = works ? "9H-17H" : "REPOS";
            }
            else if (emp.id === "5") shiftValue = "9H-12H30";
            else if (emp.id === "16") shiftValue = "11H-18H";
            else shiftValue = "9H-17H";
          }
        } else if (empIdx < 3) { // TRIO
          if (trioWorks) {
            if (emp.id === "1") shiftValue = "7H-18H";
            else {
              const isPair = diffInDays % 2 === 0;
              shiftValue = (emp.id === "2" ? (isPair ? "8H-19H" : "9H-20H") : (isPair ? "9H-20H" : "8H-19H"));
            }
          } else {
            shiftValue = isHoliday ? "FERIE" : "REPOS";
          }
        } else if (emp.id === "6") { // CLERMITE
          if (!trioWorks) {
            shiftValue = (diffInDays % 2 === 0) ? "7H-18H" : "8H-19H";
          } else {
            shiftValue = isHoliday ? "FERIE" : "REPOS";
          }
        } else if (vacataireIds.includes(emp.id)) { // VACATAIRES
          if (!trioWorks) {
            if (emp.id === vacatairesNeeded[0]) {
              const clermiteShift = schedule[dateKey]["6"];
              shiftValue = (clermiteShift === "7H-18H") ? "8H-19H" : "7H-18H";
            } else if (emp.id === vacatairesNeeded[1]) {
              shiftValue = "9H-20H";
            } else {
              shiftValue = isRestrictedDay ? (isHoliday ? "FERIE" : "REPOS") : "9H-17H";
            }
          } else {
            shiftValue = isRestrictedDay ? (isHoliday ? "FERIE" : "REPOS") : "9H-17H";
          }
        }
      }
      schedule[dateKey][emp.id] = shiftValue;
    });
  });

  return schedule;
};
