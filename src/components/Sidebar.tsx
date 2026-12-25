import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FolderKanban,
  LayoutDashboard,
  FileText,
  Settings as SettingsIcon,
  Tags,
  User,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { cn } from '../lib/utils';
import type { TranslationKey } from '../lib/i18n';
import { todayISO } from '../lib/date';

export const NAV_ITEMS: Array<{ key: string; icon: typeof LayoutDashboard; labelKey: TranslationKey }> = [
  { key: 'dashboard', icon: LayoutDashboard, labelKey: 'navDashboard' },
  { key: 'tasks', icon: Circle, labelKey: 'navTasks' },
  { key: 'today', icon: Clock, labelKey: 'navToday' },
  { key: 'upcoming', icon: Calendar, labelKey: 'navUpcoming' },
  { key: 'calendar', icon: Calendar, labelKey: 'navCalendar' },
  { key: 'projects', icon: FolderKanban, labelKey: 'navProjects' },
  { key: 'categories', icon: Tags, labelKey: 'navCategories' },
  { key: 'completed', icon: CheckCircle2, labelKey: 'navCompleted' },
  { key: 'stats', icon: BarChart3, labelKey: 'navStats' },
  { key: 'reports', icon: FileText, labelKey: 'navReports' },
  { key: 'settings', icon: SettingsIcon, labelKey: 'navSettings' },
  { key: 'profile', icon: User, labelKey: 'navProfile' },
];

export function Sidebar({
  route,
  onNavigate,
  open,
  onClose,
  isCreatorEdition,
}: {
  route: string;
  onNavigate: (r: string) => void;
  open: boolean;
  onClose: () => void;
  isCreatorEdition: boolean;
}) {
  const { t, data } = useStore();
  const today = todayISO();
  const todayCount = data.tasks.filter(
    (task) => !task.completed && task.dueDate && task.dueDate === today
  ).length;

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-50 flex w-72 flex-col p-4 transition-transform duration-300 lg:translate-x-0',
          'glass-strong m-0 lg:m-4 lg:h-[calc(100%-2rem)] lg:rounded-3xl',
          open ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'
        )}
      >
        <div className="flex items-center justify-between px-2 pb-6 pt-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/30">
              <CheckCircle2 size={20} />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight">{t('appName')}</span>
              <span className="block text-[9px] font-semibold uppercase tracking-[0.3em] text-slate-400">
                KHATIB GROUP
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('close')}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-900/5 lg:hidden dark:hover:bg-white/10"
          >
            <X size={17} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {(isCreatorEdition ? [...NAV_ITEMS, { key: 'creator', icon: ShieldCheck, labelKey: 'creatorConsole' as TranslationKey }] : NAV_ITEMS).map(({ key, icon: Icon, labelKey }) => {
            const active = route === key;
            return (
              <button
                key={key}
                onClick={() => onNavigate(key)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                  active
                    ? 'bg-gradient-to-r from-blue-500/15 to-cyan-400/10 text-blue-600 shadow-sm dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10'
                )}
              >
                <Icon size={17} className={cn(active && 'text-blue-500 dark:text-blue-300')} />
                <span className="flex-1 text-start">{t(labelKey)}</span>
                {key === 'today' && todayCount > 0 && (
                  <span className="rounded-full bg-blue-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {todayCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 rounded-2xl bg-gradient-to-br from-blue-500/10 to-cyan-400/5 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-400">KHATIB GROUP</p>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t('tagline')}</p>
        </div>
      </aside>
    </>
  );
}
