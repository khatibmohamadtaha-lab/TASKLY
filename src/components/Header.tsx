import { useEffect, useRef, useState } from 'react';
import { Check, Globe, Monitor, Moon, Sun } from 'lucide-react';
import { useStore } from '../lib/store';
import { cn, initials } from '../lib/utils';

function ThemeMenu() {
  const { t, theme, updateSettings } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const options = [
    { key: 'system', icon: Monitor, label: t('system') },
    { key: 'light', icon: Sun, label: t('light') },
    { key: 'dark', icon: Moon, label: t('dark') },
  ] as const;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('theme')}
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10"
      >
        {theme === 'system' ? <Monitor size={17} /> : theme === 'light' ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      {open && (
        <div className="glass-strong absolute end-0 top-11 z-50 w-40 overflow-hidden rounded-2xl p-1.5 animate-[pop_.15s_ease]">
          {options.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => {
                updateSettings({ theme: key });
                setOpen(false);
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition',
                theme === key ? 'bg-blue-500/10 text-blue-600 dark:text-blue-300' : 'hover:bg-slate-900/5 dark:hover:bg-white/10'
              )}
            >
              <Icon size={15} />
              <span className="flex-1 text-start">{label}</span>
              {theme === key && <Check size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LangMenu() {
  const { t, lang, updateSettings } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('language')}
        aria-expanded={open}
        className="flex h-9 items-center gap-1.5 rounded-full px-3 text-slate-600 transition hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10"
      >
        <Globe size={16} />
        <span className="text-xs font-semibold">{lang === 'en' ? 'EN' : 'فا'}</span>
      </button>
      {open && (
        <div className="glass-strong absolute end-0 top-11 z-50 w-36 overflow-hidden rounded-2xl p-1.5 animate-[pop_.15s_ease]">
          {(['en', 'fa'] as const).map((l) => (
            <button
              key={l}
              onClick={() => {
                updateSettings({ language: l });
                setOpen(false);
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition',
                lang === l ? 'bg-blue-500/10 text-blue-600 dark:text-blue-300' : 'hover:bg-slate-900/5 dark:hover:bg-white/10'
              )}
            >
              <span className="flex-1 text-start">{l === 'en' ? 'English' : 'فارسی'}</span>
              {lang === l && <Check size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { t, data } = useStore();
  return (
    <header className="header-glass sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/30">
            <Check size={16} strokeWidth={3} />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight">{t('appName')}</span>
            <span className="block text-[9px] font-semibold uppercase tracking-[0.28em] text-slate-400">
              KHATIB GROUP
            </span>
          </div>
        </div>
        <div className="ms-auto flex items-center gap-0.5">
          <LangMenu />
          <ThemeMenu />
          <button
            onClick={() => (window.location.hash = '#/profile')}
            aria-label={t('profile')}
            className="ms-1 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-cyan-400 text-xs font-bold text-white shadow-md shadow-blue-500/25 transition hover:brightness-110"
          >
            {initials(data.profile.name || '')}
          </button>
        </div>
      </div>
    </header>
  );
}
