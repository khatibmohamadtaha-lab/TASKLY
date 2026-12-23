import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { cn } from '../lib/utils';

export function ToastStack() {
  const { toasts, dismissToast } = useStore();
  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[80] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 sm:bottom-6">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'glass-strong pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl',
            'animate-[slideup_.3s_cubic-bezier(.32,.72,0,1)]'
          )}
        >
          <span
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
              toast.kind === 'success' && 'bg-emerald-500/15 text-emerald-500',
              toast.kind === 'error' && 'bg-red-500/15 text-red-500',
              toast.kind === 'info' && 'bg-blue-500/15 text-blue-500'
            )}
          >
            {toast.kind === 'success' && <CheckCircle2 size={15} />}
            {toast.kind === 'error' && <AlertCircle size={15} />}
            {toast.kind === 'info' && <Info size={15} />}
          </span>
          <span className="flex-1">{toast.message}</span>
          <button
            onClick={() => dismissToast(toast.id)}
            className="rounded-full p-1 text-slate-400 transition hover:text-slate-700 dark:hover:text-white"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
