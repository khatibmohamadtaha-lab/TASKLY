import { useMemo } from 'react';
import { useStore } from '../lib/store';
import { TaskListPage } from './TaskListPage';
import { isOverdue, todayISO, addDays, isoOf } from '../lib/date';

export function MyTasksPage({ filterQuery }: { filterQuery?: string }) {
  const { t, data } = useStore();
  return (
    <TaskListPage
      title={t('myTasks')}
      subtitle={t('taskCount', { n: data.tasks.length })}
      tasks={data.tasks}
      emptyTitle={t('noTasks')}
      emptyHint={t('noTasksHint')}
      enableDrag
      externalQuery={filterQuery}
    />
  );
}

export function TodayPage() {
  const { t, data } = useStore();
  const tasks = useMemo(() => data.tasks.filter((x) => x.dueDate === todayISO() || (!x.completed && isOverdue(x.dueDate))), [data.tasks]);
  const todayCount = tasks.filter((x) => x.dueDate === todayISO()).length;
  return (
    <TaskListPage
      title={t('navToday')}
      subtitle={todayCount > 0 ? t('focusTasks', { n: todayCount }) : undefined}
      tasks={tasks}
      emptyTitle={t('allDone')}
      emptyHint={t('noTasksHint')}
    />
  );
}

export function UpcomingPage() {
  const { t, data } = useStore();
  const tasks = useMemo(() => {
    const today = todayISO();
    const horizon = isoOf(addDays(new Date(), 30));
    return data.tasks.filter((x) => !x.completed && x.dueDate && x.dueDate > today && x.dueDate <= horizon);
  }, [data.tasks]);
  return (
    <TaskListPage
      title={t('navUpcoming')}
      tasks={tasks}
      emptyTitle={t('noUpcomingDeadlines')}
      emptyHint={t('noTasksHint')}
    />
  );
}

export function CompletedPage() {
  const { t, data } = useStore();
  const tasks = useMemo(() => data.tasks.filter((x) => x.completed), [data.tasks]);
  return (
    <TaskListPage
      title={t('navCompleted')}
      tasks={tasks}
      emptyTitle={t('noCompletedYet')}
      emptyHint={t('noTasksHint')}
      hideCompletedToggle
    />
  );
}

export function OverduePageTasks() {
  const { t, data } = useStore();
  const tasks = useMemo(() => data.tasks.filter((x) => !x.completed && isOverdue(x.dueDate)), [data.tasks]);
  return (
    <TaskListPage title={t('overdue')} tasks={tasks} emptyTitle={t('noOverdue')} emptyHint={t('noTasksHint')} />
  );
}
