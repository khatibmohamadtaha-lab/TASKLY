import { useMemo } from 'react';
import { Flame, Target, TrendingUp } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHeader } from '../components/ui';
import { PRIORITY_STYLES } from '../components/TaskItem';
import { toPersianDigits, weekdayShort, isoOf } from '../lib/date';
import { cn } from '../lib/utils';
import type { Priority } from '../types';
import type { TranslationKey } from '../lib/i18n';

export function StatsPage() {
  const { t, data, lang } = useStore();
  const num = lang === 'fa' ? toPersianDigits : (s: string | number) => String(s);

  const stats = useMemo(() => {
    const total = data.tasks.length;
    const completed = data.tasks.filter((x) => x.completed).length;
    const pending = total - completed;
    const today = new Date();
    const todayIso = isoOf(today);
    const overdue = data.tasks.filter((x) => !x.completed && x.dueDate && x.dueDate < todayIso).length;
    const byPriority: Record<Priority, number> = { low: 0, medium: 0, high: 0, urgent: 0 };
    for (const task of data.tasks) byPriority[task.priority]++;
    const priorityMax = Math.max(1, ...Object.values(byPriority));

    const trend: Array<{ label: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const iso = isoOf(d);
      trend.push({
        label: weekdayShort(lang)[d.getDay()],
        count: data.tasks.filter((x) => x.completedAt?.slice(0, 10) === iso).length,
      });
    }
    const trendMax = Math.max(1, ...trend.map((x) => x.count));

    // streak: consecutive days (ending today or yesterday) with >=1 completed task
    const completedDays = new Set(data.tasks.filter((x) => x.completedAt).map((x) => x.completedAt!.slice(0, 10)));
    let streak = 0;
    const probe = new Date(today);
    if (!completedDays.has(isoOf(probe))) probe.setDate(probe.getDate() - 1);
    while (completedDays.has(isoOf(probe))) {
      streak++;
      probe.setDate(probe.getDate() - 1);
    }

    const catCounts = new Map<string, number>();
    for (const task of data.tasks) {
      if (!task.categoryId) continue;
      catCounts.set(task.categoryId, (catCounts.get(task.categoryId) || 0) + 1);
    }
    const topCat = [...catCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const topCatName = topCat
      ? (() => {
          const c = data.categories.find((x) => x.id === topCat[0]);
          return c ? (lang === 'fa' ? c.nameFa : c.name) : '—';
        })()
      : null;

    return {
      total,
      completed,
      pending,
      overdue,
      byPriority,
      priorityMax,
      trend,
      trendMax,
      streak,
      pct: total ? Math.round((completed / total) * 100) : 0,
      topCatName,
    };
  }, [data, lang]);

  const cards = [
    { label: t('statsTotal'), value: stats.total, icon: Target, tone: 'text-blue-500 bg-blue-500/12' },
    { label: t('statsCompleted'), value: stats.completed, icon: TrendingUp, tone: 'text-emerald-500 bg-emerald-500/12' },
    { label: t('statsPending'), value: stats.pending, icon: Target, tone: 'text-amber-500 bg-amber-500/12' },
    { label: t('statsOverdue'), value: stats.overdue, icon: Target, tone: 'text-red-500 bg-red-500/12' },
  ];

  return (
    <div>
      <PageHeader title={t('statistics')} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="glass glass-hover rounded-3xl p-5">
            <div className={cn('mb-3 flex h-10 w-10 items-center justify-center rounded-2xl', tone)}>
              <Icon size={18} />
            </div>
            <p className="text-3xl font-bold tracking-tight">{num(value)}</p>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="glass rounded-3xl p-6">
          <h2 className="mb-5 text-base font-semibold">{t('completionTrend')}</h2>
          <div className="flex h-40 items-end justify-between gap-2">
            {stats.trend.map((d, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[10px] font-bold text-slate-400">{d.count > 0 ? num(d.count) : ''}</span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-full bg-gradient-to-t from-blue-500 to-cyan-400 transition-all duration-500"
                    style={{ height: `${Math.max(6, (d.count / stats.trendMax) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-medium text-slate-400">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass rounded-3xl p-6">
          <h2 className="mb-5 text-base font-semibold">{t('byPriority')}</h2>
          <div className="space-y-4">
            {(Object.entries(stats.byPriority) as Array<[Priority, number]>).map(([p, count]) => (
              <div key={p}>
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
                  <span className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-full', PRIORITY_STYLES[p].dot)} />
                    {t(p as TranslationKey)}
                  </span>
                  <span className="text-slate-400">{num(count)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
                  <div
                    className={cn('h-full rounded-full transition-all duration-500', PRIORITY_STYLES[p].dot)}
                    style={{ width: `${(count / stats.priorityMax) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass rounded-3xl p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <Flame size={17} className="text-orange-500" />
            {t('streak')}
          </h2>
          {stats.streak > 0 ? (
            <>
              <p className="text-5xl font-bold tracking-tight">
                {num(stats.streak)} <span className="text-lg font-medium text-slate-400">{t('streakDays')}</span>
              </p>
              <div className="mt-4 flex gap-1.5">
                {Array.from({ length: Math.min(stats.streak, 14) }).map((_, i) => (
                  <span key={i} className="h-8 flex-1 rounded-lg bg-gradient-to-t from-orange-500 to-amber-400" />
                ))}
              </div>
            </>
          ) : (
            <p className="py-4 text-sm text-slate-400">{t('noStreak')}</p>
          )}
        </div>

        <div className="glass rounded-3xl p-6">
          <h2 className="mb-4 text-base font-semibold">{t('avgCompletion')}</h2>
          <p className="text-5xl font-bold tracking-tight">{num(stats.pct)}%</p>
          {stats.topCatName && (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              {t('mostActiveCategory')}: <span className="font-semibold text-blue-500">{stats.topCatName}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
