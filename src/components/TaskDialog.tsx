import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell, Plus, Tag, Trash2, X } from 'lucide-react';
import type { Priority, Subtask, Task } from '../types';
import { useStore } from '../lib/store';
import { Modal, Field, inputCls, ProgressBar } from './ui';
import { DateWheelPicker, TimeWheelPicker } from './WheelPicker';
import { cn } from '../lib/utils';
import { isoOf, pad2, todayISO } from '../lib/date';
import type { TranslationKey } from '../lib/i18n';
import { requestReminderPermission } from '../lib/notifications';

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'urgent'];

export function TaskDialog({
  open,
  onClose,
  editing,
  presetDate,
}: {
  open: boolean;
  onClose: () => void;
  editing: Task | null;
  presetDate?: string | null;
}) {
  const { t, data, lang, addTask, updateTask, pushToast } = useStore();
  const defaultPriority = data.settings.defaultPriority;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>(defaultPriority);
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [reminderAt, setReminderAt] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [recurrence, setRecurrence] = useState<Task['recurrence']>('none');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [subInput, setSubInput] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setTitle(editing.title);
      setDescription(editing.description);
      setPriority(editing.priority);
      setDueDate(editing.dueDate || '');
      setDueTime(editing.dueTime || '');
      if (editing.reminderAt) {
        const reminder = new Date(editing.reminderAt);
        setReminderAt(Number.isNaN(reminder.getTime()) ? '' : `${isoOf(reminder)}T${pad2(reminder.getHours())}:${pad2(reminder.getMinutes())}`);
      } else {
        setReminderAt('');
      }
      setCategoryId(editing.categoryId || '');
      setProjectId(editing.projectId || '');
      setRecurrence(editing.recurrence);
      setTags([...editing.tags]);
      setSubtasks(editing.subtasks.map((s) => ({ ...s })));
      setNotes(editing.notes);
    } else {
      setTitle('');
      setDescription('');
      setPriority(defaultPriority);
      setDueDate(presetDate || '');
      setDueTime('');
      setReminderAt('');
      setCategoryId('');
      setProjectId('');
      setRecurrence('none');
      setTags([]);
      setSubtasks([]);
      setNotes('');
    }
  }, [open, editing, presetDate, defaultPriority]);

  function handleAddTag() {
    const value = tagInput.trim().replace(/^#/, '');
    if (!value) return;
    if (!tags.includes(value)) setTags([...tags, value]);
    setTagInput('');
  }

  function handleAddSubtask() {
    const value = subInput.trim();
    if (!value) return;
    setSubtasks([...subtasks, { id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: value, done: false }]);
    setSubInput('');
  }

  async function enableReminder() {
    if (!data.settings.notifications) {
      pushToast(t('notificationsDisabled'), 'info');
      return;
    }
    try {
      const result = await requestReminderPermission(lang, true);
      if (!result.granted) {
        pushToast(t('reminderPermissionDenied'), 'error');
        return;
      }
      if (!result.exact && Capacitor.isNativePlatform()) pushToast(t('reminderMayBeDelayed'), 'info');
      const preferredDate = new Date(`${dueDate || todayISO()}T${dueTime || '09:00'}`);
      const suggestedDate = preferredDate.getTime() > Date.now() ? preferredDate : new Date(Date.now() + 60 * 60 * 1000);
      setReminderAt(`${isoOf(suggestedDate)}T${pad2(suggestedDate.getHours())}:${pad2(suggestedDate.getMinutes())}`);
    } catch (error) {
      console.error('Unable to request reminder permission', error);
      pushToast(t('reminderPermissionDenied'), 'error');
    }
  }

  function handleSave() {
    if (!title.trim()) {
      setError(t('required'));
      return;
    }
    if (reminderAt) {
      const reminderDate = new Date(reminderAt);
      if (
        Number.isNaN(reminderDate.getTime()) ||
        (recurrence === 'none' && reminderDate.getTime() <= Date.now())
      ) {
        pushToast(t('reminderMustBeFuture'), 'error');
        return;
      }
    }
    const payload = {
      title: title.trim(),
      description: description.trim(),
      priority,
      dueDate: dueDate || null,
      dueTime: dueTime || null,
      reminderAt: reminderAt ? new Date(reminderAt).toISOString() : null,
      categoryId: categoryId || null,
      projectId: projectId || null,
      recurrence,
      tags,
      subtasks,
      notes,
    };
    if (editing) {
      updateTask(editing.id, payload);
    } else {
      addTask(payload);
    }
    onClose();
  }

  const doneSubs = subtasks.filter((s) => s.done).length;
  const [reminderDate = '', reminderTime = ''] = reminderAt.split('T');

  function updateReminderDate(date: string) {
    setReminderAt(date && reminderTime ? `${date}T${reminderTime}` : '');
  }

  function updateReminderTime(time: string) {
    const date = reminderDate || dueDate || todayISO();
    setReminderAt(date && time ? `${date}T${time}` : '');
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? t('editTask') : t('newTask')} wide>
      <div className="space-y-4">
        <Field label={t('title')} error={error}>
          <input
            className={inputCls}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError(null);
            }}
            placeholder={t('titlePlaceholder')}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          />
        </Field>

        <Field label={t('description')}>
          <textarea
            className={cn(inputCls, 'min-h-[70px] resize-y')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('descriptionPlaceholder')}
          />
        </Field>

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('priority')}
          </span>
          <div className="grid grid-cols-4 gap-2">
            {PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={cn(
                  'rounded-xl border px-2 py-2 text-xs font-semibold transition active:scale-95',
                  priority === p
                    ? 'border-blue-500 bg-blue-500/10 text-blue-600 shadow-sm dark:text-blue-300'
                    : 'border-slate-900/10 text-slate-500 hover:bg-slate-900/5 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5'
                )}
              >
                {t(p as TranslationKey)}
              </button>
            ))}
          </div>
        </div>

        <Field label={t('dueDate')}>
          <DateWheelPicker
            value={dueDate}
            calendar={data.settings.calendar}
            lang={lang}
            t={t}
            onChange={setDueDate}
          />
        </Field>

        <Field label={t('dueTime')}>
          <TimeWheelPicker
            value={dueTime}
            lang={lang}
            timeFormat={data.settings.timeFormat}
            t={t}
            onChange={setDueTime}
          />
        </Field>

        <div className="rounded-2xl border border-slate-900/10 bg-white/25 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input
              type="checkbox"
              checked={!!reminderAt}
              onChange={(event) => {
                if (event.target.checked) void enableReminder();
                else setReminderAt('');
              }}
              className="h-4 w-4 accent-blue-500"
            />
            <Bell size={16} className="text-blue-500" />
            {t('reminder')}
          </label>
          {reminderAt && (
            <div className="mt-3">
              <Field label={t('reminderTime')}>
                <div className="space-y-3">
                  <DateWheelPicker
                    value={reminderDate}
                    calendar={data.settings.calendar}
                    lang={lang}
                    t={t}
                    onChange={updateReminderDate}
                  />
                  <TimeWheelPicker
                    value={reminderTime}
                    lang={lang}
                    timeFormat={data.settings.timeFormat}
                    t={t}
                    onChange={updateReminderTime}
                  />
                </div>
              </Field>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {t(Capacitor.isNativePlatform() ? 'reminderScheduleHint' : 'webReminderScheduleHint')}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('category')}>
            <select className={inputCls} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">{t('noCategory')}</option>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'fa' ? c.nameFa : c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('project')}>
            <select className={inputCls} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">{t('noProject')}</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label={t('repeat')}>
          <select className={inputCls} value={recurrence} onChange={(e) => setRecurrence(e.target.value as Task['recurrence'])}>
            {( ['none', 'daily', 'weekly', 'monthly'] as const ).map((r) => (
              <option key={r} value={r}>
                {t(r as TranslationKey)}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('tags')}>
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white/60 px-2.5 py-2 dark:border-white/10 dark:bg-white/5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-sky-400/15 px-2 py-0.5 text-xs font-medium text-sky-600 dark:text-sky-300"
              >
                #{tag}
                <button onClick={() => setTags(tags.filter((x) => x !== tag))} aria-label={`${t('delete')} ${tag}`}>
                  <X size={11} />
                </button>
              </span>
            ))}
            <div className="relative min-w-[110px] flex-1">
              <Tag size={13} className="pointer-events-none absolute start-2 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full bg-transparent ps-7 text-sm outline-none placeholder:text-slate-400"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder={t('tagsPlaceholder')}
              />
            </div>
          </div>
        </Field>

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('subtasks')}
          </span>
          {subtasks.length > 0 && (
            <div className="mb-3 space-y-1.5">
              <ProgressBar value={subtasks.length ? (doneSubs / subtasks.length) * 100 : 0} />
              {subtasks.map((sub) => (
                <div key={sub.id} className="flex items-center gap-2 rounded-lg px-1 py-0.5">
                  <input
                    type="checkbox"
                    checked={sub.done}
                    onChange={(e) => setSubtasks(subtasks.map((s) => (s.id === sub.id ? { ...s, done: e.target.checked } : s)))}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  <span className={cn('flex-1 text-sm', sub.done && 'text-slate-400 line-through')}>{sub.title}</span>
                  <button
                    onClick={() => setSubtasks(subtasks.filter((s) => s.id !== sub.id))}
                    className="rounded p-1 text-slate-400 hover:text-red-500"
                    aria-label={t('delete')}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              className={inputCls}
              value={subInput}
              onChange={(e) => setSubInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSubtask())}
              placeholder={t('subtaskPlaceholder')}
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              className="shrink-0 rounded-xl bg-slate-900/5 px-3 text-slate-600 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15"
              aria-label={t('add')}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        <Field label={t('notes')}>
          <textarea
            className={cn(inputCls, 'min-h-[60px] resize-y')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('notesPlaceholder')}
          />
        </Field>
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <button
          onClick={onClose}
          className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-900/5 dark:text-slate-200 dark:hover:bg-white/10"
        >
          {t('cancel')}
        </button>
        <button
          onClick={handleSave}
          className="rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-95"
        >
          {editing ? t('saveChanges') : t('create')}
        </button>
      </div>
    </Modal>
  );
}
