import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, LayoutDashboard, Menu, Plus, Search } from 'lucide-react';
import { StoreProvider, useStore } from './lib/store';
import { SplashScreen } from './components/SplashScreen';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ToastStack } from './components/ToastStack';
import { DashboardPage } from './pages/DashboardPage';
import { MyTasksPage, TodayPage, UpcomingPage, CompletedPage } from './pages/ListPages';
import { CalendarPage } from './pages/CalendarPage';
import { ProjectsPage, CategoriesPage } from './pages/OrgPages';
import { StatsPage } from './pages/StatsPage';
import { SettingsPage, ProfilePage } from './pages/SettingsPages';
import { WeeklyReportsPage } from './pages/WeeklyReportsPage';
import { TaskDialog } from './components/TaskDialog';
import { UpdateProvider } from './lib/updateContext';
import { CreatorConsolePage } from './pages/CreatorConsolePage';

const isCreatorEdition = import.meta.env.VITE_TASKLY_EDITION === 'creator';

function AmbientBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <div
        className="ambient-orb start-[-120px] top-[-120px] h-[420px] w-[420px] bg-blue-400/25 dark:bg-blue-600/15"
      />
      <div
        className="ambient-orb end-[-100px] top-[30%] h-[360px] w-[360px] bg-cyan-300/20 dark:bg-cyan-500/10"
      />
      <div
        className="ambient-orb bottom-[-140px] start-[30%] h-[400px] w-[400px] bg-sky-300/20 dark:bg-indigo-500/10"
      />
    </div>
  );
}

const QUICK_NAV_ITEMS = [
  { route: 'dashboard', label: 'navDashboard', icon: LayoutDashboard },
  { route: 'tasks', label: 'navTasks', icon: CheckCircle2 },
  { route: 'calendar', label: 'navCalendar', icon: Calendar },
] as const;

function Shell() {
  const { t } = useStore();
  const [route, setRoute] = useState(() => window.location.hash.replace('#/', '') || 'dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [newTaskOpen, setNewTaskOpen] = useState(false);

  useEffect(() => {
    const onHash = () => {
      setRoute(window.location.hash.replace('#/', '') || 'dashboard');
      setMenuOpen(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((r: string) => {
    window.location.hash = `#/${r}`;
    setRoute(r);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const page = useMemo(() => {
    switch (route) {
      case 'tasks':
        return <MyTasksPage filterQuery={query} />;
      case 'today':
        return <TodayPage />;
      case 'upcoming':
        return <UpcomingPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'categories':
        return <CategoriesPage />;
      case 'completed':
        return <CompletedPage />;
      case 'stats':
        return <StatsPage />;
      case 'reports':
        return <WeeklyReportsPage />;
      case 'creator':
        return isCreatorEdition ? <CreatorConsolePage /> : <DashboardPage />;
      case 'settings':
        return <SettingsPage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return <DashboardPage />;
    }
  }, [route, query]);

  return (
    <div className="relative min-h-screen">
      <AmbientBackground />
      <Sidebar route={route} onNavigate={navigate} open={menuOpen} onClose={() => setMenuOpen(false)} isCreatorEdition={isCreatorEdition} />
      <div className="relative z-10 lg:ps-[calc(18rem+2rem)]">
        <Header />
        <main key={route} className="mx-auto max-w-7xl animate-[pagein_.35s_cubic-bezier(.22,1,.36,1)] px-4 py-8 pb-32 sm:px-6 lg:pb-12">
          {page}
        </main>
        <footer className="pb-24 text-center text-[11px] text-slate-400 lg:pb-8">
          {t('appName')} · KHATIB GROUP
        </footer>
      </div>
      <div className="bottom-dock fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 lg:inset-x-auto lg:start-[20rem] lg:end-8 lg:px-0">
        <div className="glass dock-glass mx-auto flex max-w-3xl items-center gap-1.5 rounded-2xl p-2.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t('menu')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10 lg:hidden"
          >
            <span className="sr-only">{t('menu')}</span>
            <Menu size={18} />
          </button>
          <nav aria-label={t('quickNavigation')} className="flex shrink-0 items-center gap-0.5 max-[280px]:hidden lg:hidden">
            {QUICK_NAV_ITEMS.map(({ route: target, label, icon: Icon }) => (
              <button
                key={target}
                type="button"
                onClick={() => navigate(target)}
                aria-label={t(label)}
                aria-current={route === target ? 'page' : undefined}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  route === target
                    ? 'bg-blue-500/12 text-blue-600 dark:text-blue-300'
                    : 'text-slate-500 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                <Icon size={17} />
              </button>
            ))}
          </nav>
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => {
                const nextQuery = event.target.value;
                setQuery(nextQuery);
                if (nextQuery && route !== 'tasks') navigate('tasks');
              }}
              onFocus={(event) => {
                if (window.matchMedia('(max-width: 1023px)').matches) {
                  const input = event.currentTarget;
                  window.setTimeout(() => input.scrollIntoView({ block: 'nearest' }), 250);
                }
              }}
              placeholder={t('searchPlaceholder')}
              className="input-glass w-full rounded-xl py-2.5 ps-10 pe-4 text-sm"
              aria-label={t('search')}
            />
          </div>
          <button
            type="button"
            onClick={() => setNewTaskOpen(true)}
            aria-label={t('newTask')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-md shadow-blue-500/20 transition hover:brightness-110 active:scale-95"
          >
            <Plus size={19} />
          </button>
        </div>
      </div>
      <TaskDialog open={newTaskOpen} onClose={() => setNewTaskOpen(false)} editing={null} />
      <ToastStack />
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <StoreProvider>
      <UpdateProvider>
        {showSplash ? (
          <SplashScreen onDone={() => setShowSplash(false)} />
        ) : (
          <Shell />
        )}
      </UpdateProvider>
    </StoreProvider>
  );
}
