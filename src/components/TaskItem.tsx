import { GripVertical, Trash2 } from 'lucide-react';
import type { CalendarSystem, Category, Project, Task, TimeFormat } from '../types';
import { formatDate, formatTime, isOverdue, relativeDueLabel, toPersianDigits } from '../lib/date';
import type { Lang, TranslationKey } from '../lib/i18n';
import { cn } from '../lib/utils';

export const PRIORITY_STYLES: Record<Task['priority'], { dot: string; chip: string }> = {
  low: { dot: 'bg-slate-400', chip: 'bg-slate-400/15 text-slate-600 dark:text-slate-300' },
  medium: { dot: 'bg-blue-500', chip: 'bg-blue-500/15 text-blue-600 dark:text-blue-300' },
  high: { dot: 'bg-orange-500', chip: 'bg-orange-500/15 text-orange-600 dark:text-orange-300' },
  urgent: { dot: 'bg-red-500', chip: 'bg-red-500/15 text-red-600 dark:text-red-300' },
};

export function TaskItem({
  task,
  t,
  lang,
  dateFormat,
  calendar,
  timeFormat,
  categories,
  projects,
  onToggle,
  onEdit,
  onDelete,
  onDuplicate,
  onDragStart,
  onDragOver,
  onDrop,
  dragging,
  dropTarget,
  compact,
}: {
  task: Task;
  t: (k: TranslationKey) => string;
  lang: Lang;
  dateFormat: 'mdy' | 'dmy' | 'iso';
  calendar: CalendarSystem;
  timeFormat: TimeFormat;
  categories: Category[];
  projects: Project[];
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
  dragging?: boolean;
  dropTarget?: boolean;
  compact?: boolean;
}) {
  const category = categories.find((c) => c.id === task.categoryId);
  const project = projects.find((p) => p.id === task.projectId);
  const overdue = !task.completed && isOverdue(task.dueDate);
  const doneSubs = task.subtasks.filter((s) => s.done).length;
  const num = lang === 'fa' ? toPersianDigits : (s: string | number) => String(s);

  return (
    <div
      draggable={!!onDragStart}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn(
        'glass glass-hover group relative rounded-2xl p-4',
        dragging && 'opacity-40',
        dropTarget && 'ring-2 ring-blue-400/60'
      )}
    >
      {onDragStart && (
        <span className="pointer-events-none absolute start-1.5 top-1/2 -translate-y-1/2 text-slate-300 opacity-0 transition group-hover:opacity-100 dark:text-slate-600">
          <GripVertical size={14} />
        </span>
      )}
      <div className="flex items-start gap-3 ps-1">
        <button
          onClick={onToggle}
          aria-label={task.completed ? t('markIncomplete') : t('markComplete')}
          className={cn(
            'mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90',
            task.completed
              ? 'border-emerald-500 bg-emerald-500 text-white'
              : 'border-slate-300 hover:border-blue-500 dark:border-slate-600'
          )}
        >
          {task.completed && (
            <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M2.5 6.5 4.8 8.8 9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>

        <div className="min-w-0 flex-1 cursor-pointer" onClick={onEdit}>
          <div className="flex items-center gap-2">
            <span
              className={cn('h-2 w-2 shrink-0 rounded-full', PRIORITY_STYLES[task.priority].dot)}
              title={t(task.priority as TranslationKey)}
            />
            <h3
              className={cn(
                'truncate text-sm font-semibold leading-snug',
                task.completed && 'text-slate-400 line-through dark:text-slate-500'
              )}
            >
              {task.title}
            </h3>
          </div>

          {task.description && !compact && (
            <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{task.description}</p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            {task.dueDate && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium',
                  overdue
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                    : 'bg-slate-900/5 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                )}
              >
                {formatDate(task.dueDate, lang, dateFormat, calendar)}
                {task.dueTime && <span className="opacity-70">· {formatTime(task.dueTime, lang, timeFormat)}</span>}
              </span>
            )}
            {project && (
              <span className="rounded-full px-2 py-0.5 font-medium" style={{ background: `${project.color}22`, color: project.color }}>
                {project.name}
              </span>
            )}
            {category && (
              <span className="rounded-full px-2 py-0.5 font-medium" style={{ background: `${category.color}22`, color: category.color }}>
                {lang === 'fa' ? category.nameFa : category.name}
              </span>
            )}
            {task.subtasks.length > 0 && (
              <span className="rounded-full bg-slate-900/5 px-2 py-0.5 font-medium text-slate-500 dark:bg-white/10 dark:text-slate-400">
                {num(doneSubs)}/{num(task.subtasks.length)}
              </span>
            )}
            {task.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-sky-400/10 px-2 py-0.5 font-medium text-sky-600 dark:text-sky-300"
              >
                #{tag}
              </span>
            ))}
            {overdue && (
              <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-semibold text-red-600 dark:text-red-400">
                {relativeDueLabel(task.dueDate!, lang)}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
          {!compact && (
            <button
              onClick={onDuplicate}
              title={t('duplicate')}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
          )}
          <button
            onClick={onDelete}
            title={t('delete')}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-500/10 hover:text-red-500"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
