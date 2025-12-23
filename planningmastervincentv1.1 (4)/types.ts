export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  contract: string; // e.g., "10+(2*25)"
  category: 'red' | 'blue' | 'green'; // For header coloring
}

export interface ShiftData {
  [dateKey: string]: { // Key format: "YYYY-MM-DD"
    [employeeId: string]: string; // Value: "7H-18H", "MAL", etc.
  };
}

export interface DayInfo {
  date: Date;
  dayName: string; // Lundi, Mardi...
  dayNumber: number;
}
