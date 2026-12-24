import type { AppData, Category, Priority, Project, Settings, Task } from '../types';

const STORAGE_KEY = 'taskflow_khatib_data_v1';
type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}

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

function sanitizeTask(value: unknown): Task | null {
  if (!isRecord(value) || typeof value.title !== 'string' || !value.title.trim()) return null;
  const task = value;
  const title = value.title;
  const subtasks = Array.isArray(task.subtasks)
    ? task.subtasks
        .filter((subtask): subtask is UnknownRecord => isRecord(subtask) && typeof subtask.title === 'string')
        .map((subtask) => ({
          id: typeof subtask.id === 'string' ? subtask.id : uid('sub'),
          title: subtask.title as string,
          done: !!subtask.done,
        }))
    : [];

  return {
    id: typeof task.id === 'string' ? task.id : uid('task'),
    title,
    description: typeof task.description === 'string' ? task.description : '',
    completed: !!task.completed,
    priority: (typeof task.priority === 'string' && ['low', 'medium', 'high', 'urgent'].includes(task.priority) ? task.priority : 'medium') as Priority,
    dueDate: typeof task.dueDate === 'string' ? task.dueDate : null,
    dueTime: typeof task.dueTime === 'string' ? task.dueTime : null,
    reminderAt: typeof task.reminderAt === 'string' ? task.reminderAt : null,
    categoryId: typeof task.categoryId === 'string' ? task.categoryId : null,
    projectId: typeof task.projectId === 'string' ? task.projectId : null,
    tags: Array.isArray(task.tags) ? task.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    subtasks,
    notes: typeof task.notes === 'string' ? task.notes : '',
    recurrence: (typeof task.recurrence === 'string' && ['none', 'daily', 'weekly', 'monthly'].includes(task.recurrence) ? task.recurrence : 'none') as Task['recurrence'],
    createdAt: typeof task.createdAt === 'string' ? task.createdAt : new Date().toISOString(),
    updatedAt: typeof task.updatedAt === 'string' ? task.updatedAt : new Date().toISOString(),
    completedAt: typeof task.completedAt === 'string' ? task.completedAt : null,
    order: typeof task.order === 'number' ? task.order : Date.now(),
  };
}

function sanitizeData(value: unknown): AppData {
  const base = emptyData();
  if (!isRecord(value)) return base;
  const raw = value;
  const profile = isRecord(raw.profile) ? raw.profile : {};
  const settings = isRecord(raw.settings) ? raw.settings : {};
  return {
    tasks: Array.isArray(raw.tasks) ? raw.tasks.map(sanitizeTask).filter((task): task is Task => task !== null) : [],
    categories: Array.isArray(raw.categories) && raw.categories.length ? raw.categories as Category[] : base.categories,
    projects: Array.isArray(raw.projects) && raw.projects.length ? raw.projects as Project[] : base.projects,
    profile: {
      name: typeof profile.name === 'string' ? profile.name : '',
      email: typeof profile.email === 'string' ? profile.email : '',
      bio: typeof profile.bio === 'string' ? profile.bio : '',
    },
    settings: {
      ...DEFAULT_SETTINGS,
      ...settings,
      calendar:
        settings.calendar === 'gregorian' || settings.calendar === 'persian'
          ? settings.calendar
          : settings.language === 'fa'
            ? 'persian'
            : 'gregorian',
      timeFormat:
        settings.timeFormat === '12h' || settings.timeFormat === '24h'
          ? settings.timeFormat
          : settings.language === 'fa'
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
  } catch {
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
