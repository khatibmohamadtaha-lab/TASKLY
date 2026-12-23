import { useRef, useState } from 'react';
import { Check, Database, Download, Globe, LayoutDashboard, Moon, Palette, Sun, Upload } from 'lucide-react';
import { useStore } from '../lib/store';
import { ConfirmDialog, Field, PageHeader, SectionHeader, inputCls } from '../components/ui';
import { cn } from '../lib/utils';
import type { Priority } from '../types';
import type { TranslationKey } from '../lib/i18n';
import { requestReminderPermission } from '../lib/notifications';
import { UpdateSection } from '../components/UpdateSection';

function Row({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900/5 py-4 last:border-0 dark:border-white/5">
      <div className="min-w-[180px]">
        <p className="text-sm font-semibold">{title}</p>
        {desc && <p className="mt-0.5 text-xs text-slate-400">{desc}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ key: T; label: string; icon?: React.ReactNode }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="glass flex items-center gap-0.5 rounded-xl p-1">
      {options.map(({ key, label, icon }) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          className={cn(
            'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
            value === key ? 'bg-blue-500 text-white shadow-md shadow-blue-500/25' : 'text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10'
          )}
        >
          {icon}
          {label}
        </button>
      ))}
    </div>
  );
}

export function SettingsPage() {
  const { t, data, lang, updateSettings, doExport, doImport, doReset, pushToast } = useStore();
  const s = data.settings;
  const [resetOpen, setResetOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => doImport(String(reader.result));
    reader.onerror = () => pushToast(t('dataInvalid'), 'error');
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div>
      <PageHeader title={t('settings')} />

      <div className="glass mb-6 rounded-3xl p-6">
        <SectionHeader title={t('appearance')} />
        <Row title={t('language')}>
          <Segmented
            value={s.language}
            onChange={(v) => updateSettings({ language: v })}
            options={[
              { key: 'en' as const, label: 'English' },
              { key: 'fa' as const, label: 'فارسی' },
            ]}
          />
        </Row>
        <Row title={t('calendarSystem')}>
          <Segmented
            value={s.calendar}
            onChange={(v) => updateSettings({ calendar: v })}
            options={[
              { key: 'gregorian' as const, label: t('gregorianCalendar') },
              { key: 'persian' as const, label: t('persianCalendar') },
            ]}
          />
        </Row>
        <Row title={t('theme')}>
          <Segmented
            value={s.theme}
            onChange={(v) => updateSettings({ theme: v })}
            options={[
              { key: 'system' as const, label: t('system'), icon: <LayoutDashboard size={13} /> },
              { key: 'light' as const, label: t('light'), icon: <Sun size={13} /> },
              { key: 'dark' as const, label: t('dark'), icon: <Moon size={13} /> },
            ]}
          />
        </Row>
        <Row title={t('timeFormat')}>
          <Segmented
            value={s.timeFormat}
            onChange={(v) => updateSettings({ timeFormat: v })}
            options={[
              { key: '12h' as const, label: t('twelveHour') },
              { key: '24h' as const, label: t('twentyFourHour') },
            ]}
          />
        </Row>
      </div>

      <div className="glass mb-6 rounded-3xl p-6">
        <SectionHeader title={t('navTasks')} />
        <Row title={t('notifications')} desc={t('notificationsDesc')}>
          <button
            role="switch"
            aria-checked={s.notifications}
            onClick={async () => {
              if (!s.notifications) {
                try {
                  const permission = await requestReminderPermission(lang);
                  if (!permission.granted) {
                    pushToast(t('reminderPermissionDenied'), 'error');
                    return;
                  }
                } catch (error) {
                  console.error('Unable to enable notifications', error);
                  pushToast(t('reminderPermissionDenied'), 'error');
                  return;
                }
              }
              updateSettings({ notifications: !s.notifications });
            }}
            className={cn(
              'relative h-7 w-12 rounded-full transition-colors',
              s.notifications ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all',
                s.notifications ? 'start-[22px]' : 'start-0.5'
              )}
            />
          </button>
        </Row>
        <Row title={t('defaultPriority')}>
          <select
            className="input-glass px-3 py-2 text-sm font-medium"
            value={s.defaultPriority}
            onChange={(e) => updateSettings({ defaultPriority: e.target.value as Priority })}
          >
            {(['low', 'medium', 'high', 'urgent'] as const).map((p) => (
              <option key={p} value={p}>
                {t(p as TranslationKey)}
              </option>
            ))}
          </select>
        </Row>
        <Row title={t('weekStart')}>
          <select
            className="input-glass px-3 py-2 text-sm font-medium"
            value={s.weekStart}
            onChange={(e) => updateSettings({ weekStart: Number(e.target.value) as 0 | 1 | 6 })}
          >
            <option value={0}>{t('sunday')}</option>
            <option value={1}>{t('monday')}</option>
            <option value={6}>{t('saturday')}</option>
          </select>
        </Row>
        <Row title={t('dateFormat')}>
          <Segmented
            value={s.dateFormat}
            onChange={(v) => updateSettings({ dateFormat: v })}
            options={[
              { key: 'mdy' as const, label: '12/25/2026' },
              { key: 'dmy' as const, label: '25/12/2026' },
              { key: 'iso' as const, label: '2026-12-25' },
            ]}
          />
        </Row>
      </div>

      <div className="glass mb-6 rounded-3xl p-6">
        <SectionHeader title={t('dashboardPrefs')} />
        {([
          ['showCompletedOnDashboard', 'showCompletedPref'],
          ['showChartOnDashboard', 'showChartPref'],
          ['showUpcomingOnDashboard', 'showUpcomingPref'],
        ] as const).map(([key, labelKey]) => (
          <Row key={key} title={t(labelKey)}>
            <button
              role="switch"
              aria-checked={s[key]}
              onClick={() => updateSettings({ [key]: !s[key] })}
              className={cn(
                'relative h-7 w-12 rounded-full transition-colors',
                s[key] ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all',
                  s[key] ? 'start-[22px]' : 'start-0.5'
                )}
              />
            </button>
          </Row>
        ))}
      </div>

      <UpdateSection />

      <div className="glass rounded-3xl p-6">
        <SectionHeader title={t('dataManagement')} />
        <div className="grid gap-3 py-2 sm:grid-cols-3">
          <button
            onClick={doExport}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-900/5 bg-white/50 p-4 text-start transition hover:bg-white dark:border-white/5 dark:bg-white/5 dark:hover:bg-white/10"
          >
            <Download size={18} className="text-blue-500" />
            <span className="text-sm font-semibold">{t('exportData')}</span>
            <span className="text-[11px] text-slate-400">{t('exportDesc')}</span>
          </button>
          <button
            onClick={() => setImportOpen(true)}
            className="flex flex-col items-start gap-2 rounded-2xl border border-slate-900/5 bg-white/50 p-4 text-start transition hover:bg-white dark:border-white/5 dark:bg-white/5 dark:hover:bg-white/10"
          >
            <Upload size={18} className="text-emerald-500" />
            <span className="text-sm font-semibold">{t('importData')}</span>
            <span className="text-[11px] text-slate-400">{t('importDesc')}</span>
          </button>
          <button
            onClick={() => setResetOpen(true)}
            className="flex flex-col items-start gap-2 rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-start transition hover:bg-red-500/10"
          >
            <Database size={18} className="text-red-500" />
            <span className="text-sm font-semibold text-red-500">{t('resetData')}</span>
            <span className="text-[11px] text-slate-400">{t('resetDesc')}</span>
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={onFile} />
      </div>

      <ConfirmDialog
        open={resetOpen}
        title={t('resetData')}
        message={t('resetConfirm')}
        confirmLabel={t('confirmDelete')}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          doReset();
          setResetOpen(false);
        }}
      />
      <ConfirmDialog
        open={importOpen}
        title={t('importData')}
        message={t('importConfirm')}
        confirmLabel={t('confirm')}
        destructive={false}
        onCancel={() => setImportOpen(false)}
        onConfirm={() => {
          setImportOpen(false);
          fileRef.current?.click();
        }}
      />
    </div>
  );
}

export function ProfilePage() {
  const { t, data, lang, updateProfile, pushToast } = useStore();
  const [name, setName] = useState(data.profile.name);
  const [email, setEmail] = useState(data.profile.email);
  const [bio, setBio] = useState(data.profile.bio);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});

  function save() {
    const next: typeof errors = {};
    if (!name.trim()) next.name = t('required');
    else if (name.trim().length < 2) next.name = t('nameTooShort');
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = t('invalidEmail');
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    updateProfile({ name: name.trim(), email: email.trim(), bio: bio.trim() });
    pushToast(t('profileSaved'), 'success');
  }

  return (
    <div>
      <PageHeader title={t('profile')} />

      <div className="mx-auto max-w-xl">
        <div className="glass rounded-3xl p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-500 to-cyan-400 text-xl font-bold text-white shadow-lg shadow-blue-500/25">
              {(name.trim() || t('guest')).trim().slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-lg font-bold">{name.trim() || t('guest')}</p>
              <p className="text-xs text-slate-400">{email.trim() || t('yourEmail')}</p>
            </div>
          </div>

          <div className="space-y-4">
            <Field label={t('yourName')} error={errors.name}>
              <input
                className={inputCls}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors((x) => ({ ...x, name: undefined }));
                }}
                placeholder={t('namePlaceholder')}
              />
            </Field>
            <Field label={t('yourEmail')} error={errors.email}>
              <input
                type="email"
                className={inputCls}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((x) => ({ ...x, email: undefined }));
                }}
                placeholder={t('emailPlaceholder')}
                dir="ltr"
              />
            </Field>
            <Field label={t('yourBio')}>
              <textarea
                className={`${inputCls} min-h-[80px] resize-y`}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={t('bioPlaceholder')}
              />
            </Field>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-900/5 p-4 text-center dark:bg-white/5">
              <p className="text-2xl font-bold">{data.tasks.length}</p>
              <p className="text-[11px] font-medium text-slate-400">{t('tasksCreated')}</p>
            </div>
            <div className="rounded-2xl bg-slate-900/5 p-4 text-center dark:bg-white/5">
              <p className="text-2xl font-bold">{data.tasks.filter((x) => x.completed).length}</p>
              <p className="text-[11px] font-medium text-slate-400">{t('tasksCompletedAll')}</p>
            </div>
          </div>

          <button
            onClick={save}
            className="mt-6 w-full rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-[.98]"
          >
            {t('saveChanges')}
          </button>
        </div>
      </div>
    </div>
  );
}
