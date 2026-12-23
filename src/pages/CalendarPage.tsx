import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHeader, ConfirmDialog } from '../components/ui';
import { TaskDialog } from '../components/TaskDialog';
import {
  addCalendarMonths,
  addDays,
  formatDate,
  formatMonthYear,
  getCalendarDateParts,
  isoOf,
  parseISO,
  startOfCalendarMonth,
  todayISO,
  toPersianDigits,
  weekdayShort,
} from '../lib/date';
import { cn } from '../lib/utils';
import type { Task } from '../types';
import type { TranslationKey } from '../lib/i18n';

type View = 'month' | 'week' | 'day';

export function CalendarPage() {
  const { t, data, lang, toggleTask, deleteTask, duplicateTask, updateSettings } = useStore();
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(todayISO());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [presetDate, setPresetDate] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const num = lang === 'fa' ? toPersianDigits : (s: string | number) => String(s);
  const calendar = data.settings.calendar;

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of data.tasks) {
      if (!task.dueDate) continue;
      const list = map.get(task.dueDate) || [];
      list.push(task);
      map.set(task.dueDate, list);
    }
    return map;
  }, [data.tasks]);

  // month grid
  const monthGrid = useMemo(() => {
    const first = startOfCalendarMonth(cursor, calendar);
    const startOffset = (first.getDay() - data.settings.weekStart + 7) % 7;
    const gridStart = addDays(first, -startOffset);
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [cursor, calendar, data.settings.weekStart]);

  const cursorParts = getCalendarDateParts(cursor, calendar);

  // week strip
  const weekDays = useMemo(() => {
    const d = parseISO(selected);
    const offset = (d.getDay() - data.settings.weekStart + 7) % 7;
    const start = addDays(d, -offset);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [selected, data.settings.weekStart]);

  const today = todayISO();

  function shift(dir: number) {
    if (view === 'month') {
      setCursor(addCalendarMonths(cursor, dir, calendar));
    } else if (view === 'week') {
      const d = parseISO(selected);
      setSelected(isoOf(addDays(d, dir * 7)));
    } else {
      const d = parseISO(selected);
      setSelected(isoOf(addDays(d, dir)));
    }
  }

  function openNew(date: string) {
    setEditing(null);
    setPresetDate(date);
    setDialogOpen(true);
  }

  function openEdit(task: Task) {
    setPresetDate(null);
    setEditing(task);
    setDialogOpen(true);
  }

  const selectedTasks = tasksByDate.get(selected) || [];
  const weekdays = weekdayShort(lang);
  const orderedWeekdays = useMemo(() => {
    const arr = [...weekdays];
    for (let i = 0; i < data.settings.weekStart; i++) arr.push(arr.shift()!);
    return arr;
  }, [weekdays, data.settings.weekStart]);

  const viewBtn = (v: View, label: string) => (
    <button
      key={v}
      onClick={() => setView(v)}
      className={cn(
        'rounded-xl px-3.5 py-1.5 text-xs font-semibold transition',
        view === v ? 'bg-blue-500 text-white shadow-md shadow-blue-500/25' : 'text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10'
      )}
    >
      {label}
    </button>
  );

  return (
    <div>
      <PageHeader
        title={t('calendar')}
        subtitle={formatMonthYear(cursor, lang, calendar)}
        action={
          <div className="flex items-center gap-2">
            <div className="glass flex items-center gap-0.5 rounded-2xl p-1">
              {viewBtn('month', t('month'))}
              {viewBtn('week', t('week'))}
              {viewBtn('day', t('day'))}
            </div>
          </div>
        }
      />

      <div className="glass rounded-3xl p-4 sm:p-6">
        {/* nav row */}
        <div className="mb-5 flex items-center justify-between">
          <button
            onClick={() => shift(-1)}
            aria-label={t('prev')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10"
          >
            {lang === 'fa' ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold sm:text-base">
              {view === 'day'
                ? formatDate(selected, lang, data.settings.dateFormat, calendar)
                : formatMonthYear(view === 'week' ? parseISO(selected) : cursor, lang, calendar)}
            </span>
            <button
              onClick={() => {
                setCursor(new Date());
                setSelected(today);
              }}
              className="ms-2 rounded-full bg-slate-900/5 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
            >
              {t('goToToday')}
            </button>
          </div>
          <button
            onClick={() => shift(1)}
            aria-label={t('next')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10"
          >
            {lang === 'fa' ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </button>
        </div>

        {view === 'month' && (
          <>
            <div className="mb-2 grid grid-cols-7 gap-1">
              {orderedWeekdays.map((w, i) => (
                <div key={i} className="py-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  {w.slice(0, 3)}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((d) => {
                const iso = isoOf(d);
                const cellParts = getCalendarDateParts(d, calendar);
                const inMonth = cellParts.year === cursorParts.year && cellParts.month === cursorParts.month;
                const isToday = iso === today;
                const dayTasks = tasksByDate.get(iso) || [];
                return (
                  <button
                    key={iso}
                    onClick={() => {
                      setSelected(iso);
                      if (dayTasks.length === 0) openNew(iso);
                    }}
                    onDoubleClick={() => openNew(iso)}
                    className={cn(
                      'flex min-h-[64px] flex-col items-start gap-1 rounded-xl border p-1.5 text-start transition sm:min-h-[84px] sm:p-2',
                      inMonth
                        ? 'border-slate-900/5 bg-white/50 hover:bg-white dark:border-white/5 dark:bg-white/5 dark:hover:bg-white/10'
                        : 'border-transparent opacity-35',
                      iso === selected && 'ring-2 ring-blue-400',
                      isToday && 'bg-blue-500/10'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold',
                        isToday && 'bg-blue-500 text-white'
                      )}
                    >
                      {num(cellParts.day)}
                    </span>
                    <div className="flex w-full flex-col gap-0.5">
                      {dayTasks.slice(0, 2).map((task) => (
                        <span
                          key={task.id}
                          className={cn(
                            'truncate rounded px-1 text-[9px] font-medium leading-4',
                            task.completed
                              ? 'bg-emerald-500/10 text-emerald-600 line-through dark:text-emerald-400'
                              : task.priority === 'urgent'
                                ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                : 'bg-blue-500/10 text-blue-600 dark:text-blue-300'
                          )}
                        >
                          {task.title}
                        </span>
                      ))}
                      {dayTasks.length > 2 && (
                        <span className="px-1 text-[9px] font-semibold text-slate-400">+{num(dayTasks.length - 2)}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {view === 'week' && (
          <div className="grid grid-cols-7 gap-2">
            {weekDays.map((d) => {
              const iso = isoOf(d);
              const cellParts = getCalendarDateParts(d, calendar);
              const dayTasks = tasksByDate.get(iso) || [];
              const isToday = iso === today;
              return (
                <div
                  key={iso}
                  onClick={() => setSelected(iso)}
                  className={cn(
                    'flex min-h-[180px] cursor-pointer flex-col rounded-2xl border p-2 transition',
                    iso === selected ? 'border-blue-400 bg-blue-500/5' : 'border-slate-900/5 bg-white/50 dark:border-white/5 dark:bg-white/5'
                  )}
                >
                  <div className="mb-2 flex items-center justify-center">
                    <span
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold',
                        isToday && 'bg-blue-500 text-white'
                      )}
                    >
                      {num(cellParts.day)}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    {dayTasks.map((task) => (
                      <button
                        key={task.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(task);
                        }}
                        className={cn(
                          'truncate rounded-lg px-1.5 py-1 text-start text-[10px] font-medium',
                          task.completed
                            ? 'bg-emerald-500/10 text-emerald-600 line-through dark:text-emerald-400'
                            : task.priority === 'urgent'
                              ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                              : 'bg-blue-500/10 text-blue-600 dark:text-blue-300'
                        )}
                      >
                        {task.title}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openNew(iso);
                    }}
                    className="mt-1 flex items-center justify-center gap-1 rounded-lg py-1 text-[10px] font-semibold text-slate-400 transition hover:bg-slate-900/5 hover:text-blue-500 dark:hover:bg-white/10"
                  >
                    <Plus size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {view === 'day' && (
          <div className="text-center">
            <p className="text-2xl font-bold">{formatDate(selected, lang, data.settings.dateFormat, calendar)}</p>
            <p className="mt-1 text-sm text-slate-400">
              {num(selectedTasks.length)} {t('itemsCount', { n: selectedTasks.length })}
            </p>
          </div>
        )}
      </div>

      {/* selected day task list */}
      <div className="glass mt-6 rounded-3xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {t('selectedDate')} · {formatDate(selected, lang, data.settings.dateFormat, calendar)}
          </h2>
          <button
            onClick={() => openNew(selected)}
            className="flex items-center gap-1.5 rounded-full bg-blue-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-500/25 transition hover:brightness-110 active:scale-95"
          >
            <Plus size={13} />
            {t('createOnDate')}
          </button>
        </div>
        {selectedTasks.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">{t('noTasksOnDate')}</p>
        ) : (
          <div className="space-y-2.5">
            {selectedTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-slate-900/5 dark:hover:bg-white/5"
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => toggleTask(task.id)}
                  className="h-4.5 w-4.5 h-[18px] w-[18px] accent-emerald-500"
                  aria-label={task.title}
                />
                <div className="min-w-0 flex-1 cursor-pointer" onClick={() => openEdit(task)}>
                  <p className={cn('truncate text-sm font-medium', task.completed && 'text-slate-400 line-through')}>
                    {task.title}
                  </p>
                </div>
                <button
                  onClick={() => setDeleting(task)}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-500/10 hover:text-red-500"
                  aria-label={t('delete')}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <TaskDialog open={dialogOpen} onClose={() => setDialogOpen(false)} editing={editing} presetDate={presetDate} />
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
