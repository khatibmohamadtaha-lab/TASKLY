export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type CalendarSystem = 'gregorian' | 'persian';
export type TimeFormat = '12h' | '24h';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  priority: Priority;
  dueDate: string | null; // ISO yyyy-mm-dd
  dueTime: string | null; // HH:mm
  reminderAt: string | null; // ISO datetime
  categoryId: string | null;
  projectId: string | null;
  tags: string[];
  subtasks: Subtask[];
  notes: string;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  order: number;
}

export interface Category {
  id: string;
  name: string;
  nameFa: string;
  color: string;
  icon: string;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  description: string;
}

export interface Profile {
  name: string;
  email: string;
  bio: string;
}

export interface Settings {
  language: 'en' | 'fa';
  theme: 'light' | 'dark' | 'system';
  calendar: CalendarSystem;
  timeFormat: TimeFormat;
  notifications: boolean;
  defaultPriority: Priority;
  weekStart: 0 | 1 | 6;
  dateFormat: 'mdy' | 'dmy' | 'iso';
  showCompletedOnDashboard: boolean;
  showChartOnDashboard: boolean;
  showUpcomingOnDashboard: boolean;
}

export interface AppData {
  tasks: Task[];
  categories: Category[];
  projects: Project[];
  profile: Profile;
  settings: Settings;
  version: number;
}

export const PRIORITY_ORDER: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};
