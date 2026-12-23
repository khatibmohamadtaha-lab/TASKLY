import { useMemo, useRef, useState } from 'react';
import { Inbox, Plus, Search as SearchIcon, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { EmptyState } from '../components/ui';
import { TaskItem } from '../components/TaskItem';
import { TaskDialog } from '../components/TaskDialog';
import { ConfirmDialog } from '../components/ui';
import { isOverdue, todayISO } from '../lib/date';
import { PRIORITY_ORDER } from '../types';
import type { Task } from '../types';
import type { TranslationKey } from '../lib/i18n';
import { cn } from '../lib/utils';

export type SortKey = 'newest' | 'oldest' | 'due' | 'priority' | 'alpha';

export function sortTasks(tasks: Task[], key: SortKey): Task[] {
  const arr = [...tasks];
  switch (key) {
    case 'oldest':
      return arr.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    case 'due':
      return arr.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate < b.dueDate ? -1 : 1;
      });
    case 'priority':
      return arr.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    case 'alpha':
      return arr.sort((a, b) => a.title.localeCompare(b.title));
    default:
      return arr.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
  }
}

export function matchTask(task: Task, query: string): boolean {
  if (!query.trim()) return true;
  const q = query.trim().toLowerCase();
  return (
    task.title.toLowerCase().includes(q) ||
    task.description.toLowerCase().includes(q) ||
    task.tags.some((tag) => tag.toLowerCase().includes(q)) ||
    task.notes.toLowerCase().includes(q)
  );
}

export function TaskListPage({
  title,
  subtitle,
  tasks,
  emptyTitle,
  emptyHint,
  enableDrag,
  hideCompletedToggle,
  externalQuery,
}: {
  title: string;
  subtitle?: string;
  tasks: Task[];
  emptyTitle: string;
  emptyHint: string;
  enableDrag?: boolean;
  hideCompletedToggle?: boolean;
  externalQuery?: string;
}) {
  const { t, data, lang, toggleTask, deleteTask, duplicateTask, reorderTasks } = useStore();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [localQuery, setLocalQuery] = useState('');
  const query = externalQuery !== undefined ? externalQuery : localQuery;
  const [showCompleted, setShowCompleted] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>('newest');
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);

  const filtered = useMemo(() => {
    let list = tasks.filter((x) => matchTask(x, query));
    if (!showCompleted) list = list.filter((x) => !x.completed);
    return sortTasks(list, sortKey);
  }, [tasks, query, showCompleted, sortKey]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          className="flex items-center gap-2 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-95"
        >
          <Plus size={16} />
          {t('newTask')}
        </button>
      </div>

      {/* toolbar */}
      <div className="glass mb-5 flex flex-wrap items-center gap-2 rounded-2xl p-2.5">
        {externalQuery === undefined && <div className="relative min-w-[160px] flex-1">
          <SearchIcon size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="input-glass w-full rounded-xl py-2 ps-9 pe-8 text-sm"
          />
          {query && (
            <button
              onClick={() => setLocalQuery('')}
              className="absolute end-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              aria-label={t('clearFilters')}
            >
              <X size={12} />
            </button>
          )}
        </div>}

        {!hideCompletedToggle && (
          <button
            onClick={() => setShowCompleted((s) => !s)}
            className={cn(
              'rounded-xl px-3 py-2 text-xs font-semibold transition',
              showCompleted
                ? 'bg-slate-900/5 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                : 'bg-blue-500/10 text-blue-600 dark:text-blue-300'
            )}
          >
            {showCompleted ? t('hideCompleted') : t('showCompleted')}
          </button>
        )}

        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="input-glass rounded-xl px-3 py-2 text-xs font-semibold"
          aria-label={t('sortBy')}
        >
          <option value="newest">{t('sortNewest')}</option>
          <option value="oldest">{t('sortOldest')}</option>
          <option value="due">{t('sortDueDate')}</option>
          <option value="priority">{t('sortPriority')}</option>
          <option value="alpha">{t('sortAlpha')}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Inbox size={26} />} title={query ? t('noResults') : emptyTitle} hint={query ? t('noResultsHint') : emptyHint} />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              t={t}
              lang={lang}
              dateFormat={data.settings.dateFormat}
              calendar={data.settings.calendar}
              timeFormat={data.settings.timeFormat}
              categories={data.categories}
              projects={data.projects}
              onToggle={() => toggleTask(task.id)}
              onEdit={() => {
                setEditing(task);
                setDialogOpen(true);
              }}
              onDelete={() => setDeleting(task)}
              onDuplicate={() => duplicateTask(task.id)}
              onDragStart={
                enableDrag
                  ? () => {
                      dragIdRef.current = task.id;
                      setDragId(task.id);
                    }
                  : undefined
              }
              onDragOver={
                enableDrag
                  ? (e) => {
                      e.preventDefault();
                      setOverId(task.id);
                    }
                  : undefined
              }
              onDrop={
                enableDrag
                  ? () => {
                      if (dragIdRef.current && dragIdRef.current !== task.id) reorderTasks(dragIdRef.current, task.id);
                      dragIdRef.current = null;
                      setDragId(null);
                      setOverId(null);
                    }
                  : undefined
              }
              dragging={dragId === task.id}
              dropTarget={overId === task.id && dragId !== task.id}
            />
          ))}
        </div>
      )}

      <TaskDialog open={dialogOpen} onClose={() => setDialogOpen(false)} editing={editing} />
      <ConfirmDialog
        open={!!deleting}
        title={t('deleteTask')}
        message={t('deleteTaskConfirm')}
        confirmLabel={t('confirmDelete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteTask(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
