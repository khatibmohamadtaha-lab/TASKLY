import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type ScheduleEvery } from '@capacitor/local-notifications';
import type { Lang } from './i18n';
import type { Task } from '../types';
import { addMonthsClamped } from './date';

const CHANNEL_ID = 'taskly-reminders';
const MAX_TIMEOUT = 2_147_000_000;
let nativeSync = Promise.resolve();
const webTimers = new Map<string, number>();

export async function requestReminderPermission(lang: Lang, requireExact = false): Promise<{ granted: boolean; exact: boolean }> {
  if (Capacitor.isNativePlatform()) {
    let status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') status = await LocalNotifications.requestPermissions();
    if (status.display !== 'granted') return { granted: false, exact: false };

    let exact = true;
    if (Capacitor.getPlatform() === 'android') {
      await LocalNotifications.createChannel({
        id: CHANNEL_ID,
        name: lang === 'fa' ? 'یادآورهای کارها' : 'Task reminders',
        description: lang === 'fa' ? 'اعلان‌های زمان‌بندی‌شدهٔ کارها' : 'Scheduled task reminders',
        importance: 5,
        visibility: 1,
        vibration: true,
      });
      if (requireExact) {
        let exactStatus = await LocalNotifications.checkExactNotificationSetting();
        if (exactStatus.exact_alarm !== 'granted') {
          await LocalNotifications.changeExactNotificationSetting();
          exactStatus = await LocalNotifications.checkExactNotificationSetting();
        }
        exact = exactStatus.exact_alarm === 'granted';
      }
    }
    return { granted: true, exact };
  }

  if (!('Notification' in window)) return { granted: false, exact: false };
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  return { granted: permission === 'granted', exact: false };
}

function notificationId(taskId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < taskId.length; i++) {
    hash ^= taskId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2_147_483_647 || 1;
}

function getReminderDate(task: Task): Date | null {
  if (!task.reminderAt) return null;
  const date = new Date(task.reminderAt);
  if (Number.isNaN(date.getTime())) return null;
  const monthlyAnchorDay = date.getDate();
  const now = new Date();
  if (date.getTime() > now.getTime()) return date;
  if (task.recurrence === 'none') return null;
  if (task.recurrence === 'daily') {
    const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000) + 1;
    date.setDate(date.getDate() + days);
  } else if (task.recurrence === 'weekly') {
    const weeks = Math.floor((now.getTime() - date.getTime()) / (7 * 86_400_000)) + 1;
    date.setDate(date.getDate() + weeks * 7);
  } else {
    const months = (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth();
    date.setTime(addMonthsClamped(date, months, monthlyAnchorDay).getTime());
    if (date.getTime() <= now.getTime()) date.setTime(addMonthsClamped(date, 1, monthlyAnchorDay).getTime());
  }
  while (date.getTime() <= now.getTime()) {
    if (task.recurrence === 'daily') date.setDate(date.getDate() + 1);
    if (task.recurrence === 'weekly') date.setDate(date.getDate() + 7);
    if (task.recurrence === 'monthly') date.setTime(addMonthsClamped(date, 1, monthlyAnchorDay).getTime());
  }
  return date;
}

function clearWebTimers() {
  for (const timer of webTimers.values()) window.clearTimeout(timer);
  webTimers.clear();
}

function scheduleWebReminder(task: Task, nextDate: Date, lang: Lang) {
  const monthlyAnchorDay = task.reminderAt ? new Date(task.reminderAt).getDate() : nextDate.getDate();
  const schedule = (target: Date) => {
    const remaining = target.getTime() - Date.now();
    if (remaining <= 0) {
      new Notification(lang === 'fa' ? 'یادآور TASKLY' : 'TASKLY reminder', {
        body: task.title,
        tag: `taskly-${task.id}`,
        icon: '/favicon.ico',
      });
      if (task.recurrence !== 'none') {
        const next = new Date(target);
        if (task.recurrence === 'daily') next.setDate(next.getDate() + 1);
        if (task.recurrence === 'weekly') next.setDate(next.getDate() + 7);
        if (task.recurrence === 'monthly') next.setTime(addMonthsClamped(next, 1, monthlyAnchorDay).getTime());
        schedule(next);
      }
      return;
    }
    const timer = window.setTimeout(() => schedule(target), Math.min(remaining, MAX_TIMEOUT));
    webTimers.set(task.id, timer);
  };
  if (Notification.permission === 'granted') schedule(nextDate);
}

async function syncNativeReminders(tasks: Task[], enabled: boolean, lang: Lang) {
  const pending = await LocalNotifications.getPending();
  const managed = pending.notifications.filter((item) => item.extra?.tasklyReminder === true);
  if (managed.length) {
    await LocalNotifications.cancel({ notifications: managed.map(({ id }) => ({ id })) });
  }
  if (!enabled) return;

  const permission = await LocalNotifications.checkPermissions();
  if (permission.display !== 'granted') return;

  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: lang === 'fa' ? 'یادآورهای کارها' : 'Task reminders',
    description: lang === 'fa' ? 'اعلان‌های زمان‌بندی‌شدهٔ کارها' : 'Scheduled task reminders',
    importance: 5,
    visibility: 1,
    vibration: true,
  });

  const usedIds = new Set<number>();
  const notifications = tasks
    .filter((task) => !task.completed && task.reminderAt)
    .map((task) => {
      let id = notificationId(task.id);
      while (usedIds.has(id)) id = id === 2_147_483_646 ? 1 : id + 1;
      usedIds.add(id);
      const at = getReminderDate(task);
      if (!at) return null;
      const repeat: ScheduleEvery | undefined =
        task.recurrence === 'none' ? undefined : task.recurrence === 'monthly' ? 'month' : task.recurrence === 'weekly' ? 'week' : 'day';
      return {
        id,
        title: lang === 'fa' ? 'یادآور TASKLY' : 'TASKLY reminder',
        body: task.title,
        schedule: { at, allowWhileIdle: true, ...(repeat ? { every: repeat, repeats: true } : {}) },
        channelId: CHANNEL_ID,
        extra: { tasklyReminder: true, taskId: task.id },
      };
    })
    .filter((notification): notification is NonNullable<typeof notification> => notification !== null);

  if (notifications.length) await LocalNotifications.schedule({ notifications });
}

export function syncTaskReminders(tasks: Task[], enabled: boolean, lang: Lang): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const run = () => syncNativeReminders(tasks, enabled, lang);
    nativeSync = nativeSync.then(run, run);
    return nativeSync;
  }

  clearWebTimers();
  if (!enabled || !('Notification' in window) || Notification.permission !== 'granted') return Promise.resolve();
  for (const task of tasks) {
    if (task.completed || !task.reminderAt) continue;
    const at = getReminderDate(task);
    if (at) scheduleWebReminder(task, at, lang);
  }
  return Promise.resolve();
}
