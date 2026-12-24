import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { AppData, Category, Profile, Project, Settings, Task } from '../types';
import { DEFAULT_SETTINGS, exportData, importData, loadData, makeTask, resetData, saveData } from './storage';
import { addMonthsClamped } from './date';
import { translations, type TranslationKey } from './i18n';
import { syncTaskReminders } from './notifications';

export type Toast = { id: number; message: string; kind: 'success' | 'error' | 'info' };

interface StoreValue {
  data: AppData;
  lang: 'en' | 'fa';
  dir: 'ltr' | 'rtl';
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  theme: Settings['theme'];
  resolvedTheme: 'light' | 'dark';
  // task ops
  addTask: (partial: Partial<Task> & { title: string }) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  duplicateTask: (id: string) => void;
  toggleTask: (id: string) => void;
  reorderTasks: (sourceId: string, targetId: string) => void;
  // project ops
  addProject: (p: Omit<Project, 'id'>) => void;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  // category ops
  addCategory: (c: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  deleteCategory: (id: string) => void;
  // profile & settings
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  // data
  doExport: () => Promise<void>;
  doImport: (json: string) => void;
  doReset: () => void;
  // toasts
  toasts: Toast[];
  pushToast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

let toastSeq = 1;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    saveData(data);
  }, [data]);

  const lang = data.settings.language;
  const dir: 'ltr' | 'rtl' = lang === 'fa' ? 'rtl' : 'ltr';
  const theme = data.settings.theme;
  const resolvedTheme = useMemo<'light' | 'dark'>(() => {
    if (theme !== 'system') return theme;
    if (typeof window === 'undefined' || !window.matchMedia) return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = dir;
    root.classList.toggle('dark', resolvedTheme === 'dark');
  }, [lang, dir, resolvedTheme]);

  useEffect(() => {
    if (theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setData((d) => ({ ...d }));
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      const table = translations[lang] as Record<string, string>;
      const fallback = translations.en as Record<string, string>;
      let out = table[key] ?? fallback[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) out = out.replace(`{${k}}`, String(v));
      }
      return out;
    },
    [lang]
  );

  const pushToast = useCallback((message: string, kind: Toast['kind'] = 'info') => {
    const id = toastSeq++;
    setToasts((ts) => [...ts, { id, message, kind }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3500);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((ts) => ts.filter((x) => x.id !== id)), []);

  useEffect(() => {
    syncTaskReminders(data.tasks, data.settings.notifications, lang).catch((error: unknown) => {
      console.error('Unable to synchronize task reminders', error);
      pushToast(
        lang === 'fa' ? 'زمان‌بندی یادآورها انجام نشد.' : 'Task reminders could not be synchronized.',
        'error'
      );
    });
  }, [data.tasks, data.settings.notifications, lang, pushToast]);

  const mutate = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), []);

  const touch = (task: Task, patch: Partial<Task>): Task => ({
    ...task,
    ...patch,
    updatedAt: new Date().toISOString(),
  });

  const addTask: StoreValue['addTask'] = useCallback(
    (partial) => {
      const task = makeTask(partial, data.settings.defaultPriority);
      mutate((d) => ({ ...d, tasks: [task, ...d.tasks] }));
      return task;
    },
    [data.settings.defaultPriority, mutate]
  );

  const updateTask: StoreValue['updateTask'] = useCallback(
    (id, patch) => {
      mutate((d) => ({
        ...d,
        tasks: d.tasks.map((t) => {
          if (t.id !== id) return t;
          const next = touch(t, patch);
          // recurring task completed → spawn next occurrence
          if (patch.completed === true && !t.completed && t.recurrence !== 'none') {
            if (next.dueDate) {
              const base = new Date(next.dueDate + 'T00:00:00');
              if (t.recurrence === 'daily') base.setDate(base.getDate() + 1);
              if (t.recurrence === 'weekly') base.setDate(base.getDate() + 7);
              if (t.recurrence === 'monthly') base.setTime(addMonthsClamped(base, 1).getTime());
              const nd = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
              let reminderAt = t.reminderAt;
              if (reminderAt) {
                const reminderDate = new Date(reminderAt);
                if (t.recurrence === 'daily') reminderDate.setDate(reminderDate.getDate() + 1);
                if (t.recurrence === 'weekly') reminderDate.setDate(reminderDate.getDate() + 7);
                if (t.recurrence === 'monthly') reminderDate.setTime(addMonthsClamped(reminderDate, 1).getTime());
                reminderAt = reminderDate.toISOString();
              }
              const spawned = makeTask({ ...t, id: undefined as unknown as string, completed: false, completedAt: null, dueDate: nd, reminderAt, title: t.title } as Partial<Task> & { title: string }, next.priority);
              spawned.id = `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
              spawned.createdAt = new Date().toISOString();
              spawned.updatedAt = spawned.createdAt;
              queueMicrotask(() => mutate((d2) => ({ ...d2, tasks: [spawned, ...d2.tasks] })));
            }
          }
          return next;
        }),
      }));
    },
    [mutate]
  );

  const deleteTask: StoreValue['deleteTask'] = useCallback(
    (id) => mutate((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) })),
    [mutate]
  );

  const duplicateTask: StoreValue['duplicateTask'] = useCallback(
    (id) => {
      mutate((d) => {
        const src = d.tasks.find((t) => t.id === id);
        if (!src) return d;
        const now = new Date().toISOString();
        const copy: Task = {
          ...src,
          id: `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          title: `${src.title} (copy)`,
          completed: false,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
          subtasks: src.subtasks.map((s) => ({ ...s, id: `sub-${Math.random().toString(36).slice(2, 10)}`, done: false })),
        };
        return { ...d, tasks: [copy, ...d.tasks] };
      });
    },
    [mutate]
  );

  const toggleTask: StoreValue['toggleTask'] = useCallback(
    (id) => {
      const task = data.tasks.find((item) => item.id === id);
      if (!task) return;
      const completed = !task.completed;
      updateTask(id, { completed, completedAt: completed ? new Date().toISOString() : null });
    },
    [data.tasks, updateTask]
  );

  const reorderTasks: StoreValue['reorderTasks'] = useCallback(
    (sourceId, targetId) => {
      mutate((d) => {
        if (sourceId === targetId) return d;
        const tasks = [...d.tasks];
        const from = tasks.findIndex((t) => t.id === sourceId);
        const to = tasks.findIndex((t) => t.id === targetId);
        if (from === -1 || to === -1) return d;
        const [moved] = tasks.splice(from, 1);
        tasks.splice(to, 0, moved);
        return { ...d, tasks: tasks.map((t, i) => ({ ...t, order: i })) };
      });
    },
    [mutate]
  );

  const addProject: StoreValue['addProject'] = useCallback(
    (p) => mutate((d) => ({ ...d, projects: [...d.projects, { ...p, id: `proj-${Date.now().toString(36)}` }] })),
    [mutate]
  );
  const updateProject: StoreValue['updateProject'] = useCallback(
    (id, patch) => mutate((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    [mutate]
  );
  const deleteProject: StoreValue['deleteProject'] = useCallback(
    (id) =>
      mutate((d) => ({
        ...d,
        projects: d.projects.filter((p) => p.id !== id),
        tasks: d.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
      })),
    [mutate]
  );

  const addCategory: StoreValue['addCategory'] = useCallback(
    (c) => mutate((d) => ({ ...d, categories: [...d.categories, { ...c, id: `cat-${Date.now().toString(36)}` }] })),
    [mutate]
  );
  const updateCategory: StoreValue['updateCategory'] = useCallback(
    (id, patch) => mutate((d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
    [mutate]
  );
  const deleteCategory: StoreValue['deleteCategory'] = useCallback(
    (id) =>
      mutate((d) => ({
        ...d,
        categories: d.categories.filter((c) => c.id !== id),
        tasks: d.tasks.map((t) => (t.categoryId === id ? { ...t, categoryId: null } : t)),
      })),
    [mutate]
  );

  const updateProfile: StoreValue['updateProfile'] = useCallback(
    (patch) => mutate((d) => ({ ...d, profile: { ...d.profile, ...patch } })),
    [mutate]
  );

  const updateSettings: StoreValue['updateSettings'] = useCallback(
    (patch) => mutate((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
    [mutate]
  );

  const doExport: StoreValue['doExport'] = useCallback(async () => {
    const fileName = `taskly-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const json = exportData(data);
    if (Capacitor.isNativePlatform()) {
      try {
        const file = await Filesystem.writeFile({
          path: fileName,
          data: json,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        await Share.share({
          title: lang === 'fa' ? 'پشتیبان کارها' : 'TASKLY backup',
          dialogTitle: lang === 'fa' ? 'اشتراک‌گذاری نسخه پشتیبان' : 'Share your backup',
          files: [file.uri],
        });
      } catch (error) {
        console.error('Unable to export TASKLY backup', error);
        pushToast(t('exportFailed'), 'error');
      }
      return;
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(lang === 'fa' ? 'فایل پشتیبان دانلود شد.' : 'Backup downloaded.', 'success');
  }, [data, lang, pushToast, t]);

  const doImport: StoreValue['doImport'] = useCallback(
    (json) => {
      try {
        const clean = importData(json);
        setData(clean);
        pushToast(lang === 'fa' ? 'داده‌ها با موفقیت وارد شدند.' : 'Data imported successfully.', 'success');
      } catch {
        pushToast(
          lang === 'fa' ? 'فایل انتخاب‌شده یک نسخه پشتیبان معتبر نیست.' : 'The selected file is not a valid backup.',
          'error'
        );
      }
    },
    [lang, pushToast]
  );

  const doReset: StoreValue['doReset'] = useCallback(() => {
    const fresh = resetData();
    setData({ ...fresh, settings: { ...DEFAULT_SETTINGS } });
    pushToast(lang === 'fa' ? 'همه داده‌ها پاک شدند.' : 'All data cleared.', 'info');
  }, [lang, pushToast]);

  const value: StoreValue = {
    data,
    lang,
    dir,
    t,
    theme,
    resolvedTheme,
    addTask,
    updateTask,
    deleteTask,
    duplicateTask,
    toggleTask,
    reorderTasks,
    addProject,
    updateProject,
    deleteProject,
    addCategory,
    updateCategory,
    deleteCategory,
    updateProfile,
    updateSettings,
    doExport,
    doImport,
    doReset,
    toasts,
    pushToast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
