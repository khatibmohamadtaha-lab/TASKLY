import { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Circle, ListTodo, Plus, Sparkles, TrendingUp } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHeader, EmptyState, ProgressBar } from '../components/ui';
import { TaskItem } from '../components/TaskItem';
import { TaskDialog } from '../components/TaskDialog';
import { formatDate, formatLongDate, isOverdue, todayISO, toPersianDigits } from '../lib/date';
import { cn } from '../lib/utils';
import type { Task } from '../types';

export function DashboardPage() {
  const { t, data, lang, toggleTask, deleteTask, duplicateTask, addTask } = useStore();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [quick, setQuick] = useState('');
  const dateFormat = data.settings.dateFormat;

  const stats = useMemo(() => {
    const tasks = data.tasks;
    const today = todayISO();
    const total = tasks.length;
    const completed = tasks.filter((x) => x.completed).length;
    const pending = total - completed;
    const overdue = tasks.filter((x) => !x.completed && isOverdue(x.dueDate)).length;
    const dueToday = tasks.filter((x) => !x.completed && x.dueDate === today).length;
    const pct = total ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pending, overdue, dueToday, pct };
  }, [data.tasks]);

  const weekly = useMemo(() => {
    const days: Array<{ label: string; count: number; isToday: boolean }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const count = data.tasks.filter((x) => x.completedAt?.slice(0, 10) === iso).length;
      days.push({
        label: lang === 'fa' ? ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'][d.getDay()] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()],
        count,
        isToday: i === 0,
      });
    }
    return days;
  }, [data.tasks, lang]);
  const weekMax = Math.max(1, ...weekly.map((w) => w.count));
  const weekTotal = weekly.reduce((a, b) => a + b.count, 0);

  const upcoming = useMemo(
    () =>
      data.tasks
        .filter((x) => !x.completed && x.dueDate && x.dueDate >= todayISO())
        .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
        .slice(0, 5),
    [data.tasks]
  );

  const recent = useMemo(
    () => [...data.tasks].sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1)).slice(0, 5),
    [data.tasks]
  );

  const todayTasks = data.tasks.filter((x) => x.dueDate === todayISO() && !x.completed);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('goodMorning') : hour < 18 ? t('goodAfternoon') : t('goodEvening');
  const name = data.profile.name || t('guest');
  const num = lang === 'fa' ? toPersianDigits : (s: string | number) => String(s);

  function quickAdd() {
    const title = quick.trim();
    if (!title) return;
    addTask({ title, dueDate: todayISO() });
    setQuick('');
  }

  const cards = [
    { label: t('totalTasks'), value: stats.total, icon: ListTodo, tone: 'from-blue-500/15 to-blue-400/5 text-blue-500' },
    { label: t('completed'), value: stats.completed, icon: CheckCircle2, tone: 'from-emerald-500/15 to-emerald-400/5 text-emerald-500' },
    { label: t('pending'), value: stats.pending, icon: Circle, tone: 'from-amber-500/15 to-amber-400/5 text-amber-500' },
    { label: t('overdue'), value: stats.overdue, icon: CalendarClock, tone: 'from-red-500/15 to-red-400/5 text-red-500' },
  ];

  return (
    <div>
      <PageHeader title={`${greeting}, ${name}`} subtitle={formatLongDate(new Date(), lang, data.settings.calendar)} />

      {/* stat cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="glass glass-hover rounded-3xl p-5">
            <div className={cn('mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br', tone)}>
              <Icon size={19} />
            </div>
            <p className="text-3xl font-bold tracking-tight">{num(value)}</p>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* completion + chart */}
        <div className="glass rounded-3xl p-6">
          <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400">{t('completionRate')}</h2>
          <div className="mt-3 flex items-end gap-2">
            <span className="text-4xl font-bold tracking-tight">{num(stats.pct)}%</span>
          </div>
          <ProgressBar value={stats.pct} className="mt-4" />
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {num(stats.completed)} / {num(stats.total)} {t('tasks').toLowerCase()}
          </p>

          {data.settings.showChartOnDashboard && (
            <>
              <div className="my-5 h-px bg-slate-900/5 dark:bg-white/5" />
              <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400">{t('weeklyProductivity')}</h2>
              <div className="mt-4 flex h-28 items-end justify-between gap-2">
                {weekly.map((d, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={cn(
                          'w-full rounded-full bg-gradient-to-t transition-all duration-500',
                          d.isToday ? 'from-blue-500 to-cyan-400' : 'from-blue-500/40 to-cyan-400/30'
                        )}
                        style={{ height: `${Math.max(6, (d.count / weekMax) * 100)}%` }}
                        title={`${d.count}`}
                      />
                    </div>
                    <span className={cn('text-[10px] font-medium', d.isToday ? 'text-blue-500' : 'text-slate-400')}>
                      {d.label}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-500">
                <TrendingUp size={13} />
                {num(weekTotal)} {t('tasksCompletedPhrase')}
              </p>
            </>
          )}
        </div>

        {/* today focus */}
        <div className="glass rounded-3xl p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Sparkles size={17} className="text-blue-500" />
              {t('overview')}
            </h2>
            <button
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-full bg-blue-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-500/25 transition hover:brightness-110 active:scale-95"
            >
              <Plus size={13} />
              {t('newTask')}
            </button>
          </div>

          <div className="relative mb-4">
            <input
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && quickAdd()}
              placeholder={t('quickAdd')}
              className="input-glass w-full rounded-2xl py-3 pe-24 ps-4 text-sm"
            />
            <button
              onClick={quickAdd}
              disabled={!quick.trim()}
              className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow transition enabled:hover:brightness-110 disabled:opacity-40"
            >
              {t('add')}
            </button>
          </div>

          {todayTasks.length === 0 ? (
            <EmptyState icon={<CheckCircle2 size={26} />} title={t('allDone')} hint={t('noTasksHint')} />
          ) : (
            <div className="space-y-2.5">
              {todayTasks.slice(0, 6).map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  t={t}
                  lang={lang}
                  dateFormat={dateFormat}
                  calendar={data.settings.calendar}
                  timeFormat={data.settings.timeFormat}
                  categories={data.categories}
                  projects={data.projects}
                  onToggle={() => toggleTask(task.id)}
                  onEdit={() => {
                    setEditing(task);
                    setDialogOpen(true);
                  }}
                  onDelete={() => deleteTask(task.id)}
                  onDuplicate={() => duplicateTask(task.id)}
                  compact
                />
              ))}
            </div>
          )}
        </div>

        {/* upcoming */}
        {data.settings.showUpcomingOnDashboard && (
          <div className="glass rounded-3xl p-6">
            <h2 className="mb-4 text-base font-semibold">{t('upcomingDeadlines')}</h2>
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">{t('noUpcomingDeadlines')}</p>
            ) : (
              <div className="space-y-3">
                {upcoming.map((task) => (
                  <div
                    key={task.id}
                    className="flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-slate-900/5 dark:hover:bg-white/5"
                    onClick={() => {
                      setEditing(task);
                      setDialogOpen(true);
                    }}
                  >
                    <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-500/10 text-[10px] font-bold leading-tight text-blue-600 dark:text-blue-300">
                      <span>{task.dueDate!.slice(8, 10)}</span>
                      <span className="opacity-60">{task.dueDate!.slice(5, 7)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{task.title}</p>
                      <p className="text-[11px] text-slate-400">{formatDate(task.dueDate!, lang, dateFormat, data.settings.calendar)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* recent */}
        {data.settings.showCompletedOnDashboard && (
          <div className="glass rounded-3xl p-6 lg:col-span-2">
            <h2 className="mb-4 text-base font-semibold">{t('recentActivity')}</h2>
            <div className="space-y-2.5">
              {recent.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  t={t}
                  lang={lang}
                  dateFormat={dateFormat}
                  calendar={data.settings.calendar}
                  timeFormat={data.settings.timeFormat}
                  categories={data.categories}
                  projects={data.projects}
                  onToggle={() => toggleTask(task.id)}
                  onEdit={() => {
                    setEditing(task);
                    setDialogOpen(true);
                  }}
                  onDelete={() => deleteTask(task.id)}
                  onDuplicate={() => duplicateTask(task.id)}
                  compact
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <TaskDialog open={dialogOpen} onClose={() => setDialogOpen(false)} editing={editing} />
    </div>
  );
}
