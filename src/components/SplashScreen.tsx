import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { cn } from '../lib/utils';

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const { t } = useStore();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDone();
      return;
    }
    const a = setTimeout(() => setLeaving(true), 1550);
    const b = setTimeout(onDone, 2050);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [onDone]);

  return (
    <div
      className={cn(
        'fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#07080d] transition-all duration-500',
        leaving && 'scale-105 opacity-0'
      )}
    >
      {/* ambient glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/20 blur-[130px]" />
        <div className="absolute left-[30%] top-[35%] h-[260px] w-[260px] rounded-full bg-cyan-400/10 blur-[110px]" />
        <div className="absolute bottom-[20%] right-[25%] h-[220px] w-[220px] rounded-full bg-sky-400/10 blur-[100px]" />
      </div>

      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="mb-7 flex h-12 w-12 animate-[pop_.7s_cubic-bezier(.22,1,.36,1)_both] items-center justify-center rounded-2xl border border-white/15 bg-white/[0.07] text-cyan-300 shadow-[0_0_50px_rgba(34,211,238,0.12)] backdrop-blur-xl">
          <CheckCircle2 size={23} />
        </div>

        <h1
          className="animate-[splashin_.75s_cubic-bezier(.22,1,.36,1)_both] bg-gradient-to-b from-white via-white to-slate-300 bg-clip-text text-5xl font-extrabold tracking-[0.22em] text-transparent sm:text-7xl sm:tracking-[0.28em]"
          style={{ animationDelay: '.2s', textShadow: '0 0 80px rgba(147,197,253,0.3)' }}
        >
          TASKLY
        </h1>

        <div
          className="mt-5 h-px w-24 animate-[splashline_.8s_cubic-bezier(.22,1,.36,1)_both] bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent"
          style={{ animationDelay: '.65s' }}
        />

        <p
          className="mt-5 animate-[splashin_.8s_cubic-bezier(.22,1,.36,1)_both] text-xs font-semibold tracking-[0.38em] text-slate-300 sm:text-sm"
          style={{ animationDelay: '.78s' }}
        >
          KHATIB GROUP
        </p>

        <p
          className="mt-5 animate-[splashin_.8s_cubic-bezier(.22,1,.36,1)_both] text-sm font-light tracking-wide text-slate-400 sm:text-base"
          style={{ animationDelay: '.95s' }}
        >
          {t('tagline')}
        </p>
      </div>

      <button
        onClick={onDone}
        aria-label={t('splashSkip')}
        className="absolute bottom-10 rounded-full border border-white/10 px-5 py-2 text-xs font-medium text-slate-400 backdrop-blur-md transition hover:bg-white/5 hover:text-white"
      >
        {t('splashSkip')}
      </button>
    </div>
  );
}
