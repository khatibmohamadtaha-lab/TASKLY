import type { AppData, Category, Priority, Project, Settings, Task } from '../types';

const STORAGE_KEY = 'taskflow_khatib_data_v1';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-work', name: 'Work', nameFa: 'کاری', color: '#3B82F6', icon: 'briefcase' },
  { id: 'cat-personal', name: 'Personal', nameFa: 'شخصی', color: '#10B981', icon: 'heart' },
  { id: 'cat-health', name: 'Health', nameFa: 'سلامت', color: '#F59E0B', icon: 'activity' },
  { id: 'cat-learning', name: 'Learning', nameFa: 'یادگیری', color: '#8B5CF6', icon: 'book' },
];

export const DEFAULT_PROJECTS: Project[] = [
  { id: 'proj-launch', name: 'Website Launch', color: '#3B82F6', description: 'Ship the new marketing site' },
  { id: 'proj-fitness', name: 'Fitness Plan', color: '#10B981', description: '12-week training program' },
];

export const DEFAULT_SETTINGS: Settings = {
  language: 'en',
  theme: 'system',
  calendar: 'gregorian',
  timeFormat: '12h',
  notifications: true,
  defaultPriority: 'medium',
  weekStart: 1,
  dateFormat: 'mdy',
  showCompletedOnDashboard: true,
  showChartOnDashboard: true,
  showUpcomingOnDashboard: true,
};

function emptyData(): AppData {
  const now = new Date().toISOString();
  return {
    tasks: [],
    categories: DEFAULT_CATEGORIES,
    projects: DEFAULT_PROJECTS,
    profile: { name: '', email: '', bio: '' },
    settings: { ...DEFAULT_SETTINGS },
    version: 1,
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function makeTask(partial: Partial<Task> & { title: string }, defaultPriority: Priority): Task {
  const now = new Date().toISOString();
  return {
    id: uid('task'),
    description: '',
    completed: false,
    priority: defaultPriority,
    dueDate: null,
    dueTime: null,
    reminderAt: null,
    categoryId: null,
    projectId: null,
    tags: [],
    subtasks: [],
    notes: '',
    recurrence: 'none',
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    order: Date.now(),
    ...partial,
  };
}

function sanitizeTask(t: any): Task | null {
  if (!t || typeof t !== 'object' || typeof t.title !== 'string' || !t.title.trim()) return null;
  return {
    id: typeof t.id === 'string' ? t.id : uid('task'),
    title: t.title,
    description: typeof t.description === 'string' ? t.description : '',
    completed: !!t.completed,
    priority: (['low', 'medium', 'high', 'urgent'].includes(t.priority) ? t.priority : 'medium') as Priority,
    dueDate: typeof t.dueDate === 'string' ? t.dueDate : null,
    dueTime: typeof t.dueTime === 'string' ? t.dueTime : null,
    reminderAt: typeof t.reminderAt === 'string' ? t.reminderAt : null,
    categoryId: typeof t.categoryId === 'string' ? t.categoryId : null,
    projectId: typeof t.projectId === 'string' ? t.projectId : null,
    tags: Array.isArray(t.tags) ? t.tags.filter((x: unknown) => typeof x === 'string') : [],
    subtasks: Array.isArray(t.subtasks)
      ? t.subtasks
          .filter((s: any) => s && typeof s.title === 'string')
          .map((s: any) => ({ id: s.id || uid('sub'), title: s.title, done: !!s.done }))
      : [],
    notes: typeof t.notes === 'string' ? t.notes : '',
    recurrence: (['none', 'daily', 'weekly', 'monthly'].includes(t.recurrence) ? t.recurrence : 'none') as Task['recurrence'],
    createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
    updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : new Date().toISOString(),
    completedAt: typeof t.completedAt === 'string' ? t.completedAt : null,
    order: typeof t.order === 'number' ? t.order : Date.now(),
  };
}

function sanitizeData(raw: any): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== 'object') return base;
  return {
    tasks: Array.isArray(raw.tasks) ? raw.tasks.map(sanitizeTask).filter(Boolean) : [],
    categories: Array.isArray(raw.categories) && raw.categories.length ? raw.categories : base.categories,
    projects: Array.isArray(raw.projects) && raw.projects.length ? raw.projects : base.projects,
    profile: {
      name: raw.profile?.name || '',
      email: raw.profile?.email || '',
      bio: raw.profile?.bio || '',
    },
    settings: {
      ...DEFAULT_SETTINGS,
      ...(raw.settings || {}),
      calendar:
        raw.settings?.calendar === 'gregorian' || raw.settings?.calendar === 'persian'
          ? raw.settings.calendar
          : raw.settings?.language === 'fa'
            ? 'persian'
            : 'gregorian',
      timeFormat:
        raw.settings?.timeFormat === '12h' || raw.settings?.timeFormat === '24h'
          ? raw.settings.timeFormat
          : raw.settings?.language === 'fa'
            ? '24h'
            : '12h',
    },
    version: 1,
  };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return sanitizeData(JSON.parse(raw));
  } catch {
    return emptyData();
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    // storage full or unavailable — ignore to avoid crashing the app
  }
}

export function exportData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function importData(json: string): AppData {
  const parsed = JSON.parse(json);
  const clean = sanitizeData(parsed);
  saveData(clean);
  return clean;
}

export function resetData(): AppData {
  const fresh = emptyData();
  saveData(fresh);
  return fresh;
}
