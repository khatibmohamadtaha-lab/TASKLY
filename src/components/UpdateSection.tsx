import { useStore } from '../lib/store';
import { useUpdates } from '../lib/updateContext';
import { Download, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';
import { SectionHeader } from './ui';

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UpdateSection() {
  const { t, lang } = useStore();
  const updates = useUpdates();
  const status = !updates.isAndroid
    ? t('updatesAndroidOnly')
    : !updates.repositoryConfigured
      ? t('updatesNotConfigured')
      : updates.checking
        ? t('checkingForUpdates')
        : updates.error
          ? `${t('updateError')}: ${updates.error}`
          : updates.manifest
            ? t('updateAvailable')
            : updates.hasChecked
              ? t('appUpToDate')
              : t('updateNotChecked');

  const progress = updates.downloadProgress;
  const progressLabel = progress
    ? progress.percent >= 0
      ? `${progress.percent}%`
      : formatBytes(progress.downloadedBytes)
    : '';

  return (
    <section className="glass mb-6 rounded-3xl p-6">
      <SectionHeader title={t('appUpdates')} />
      <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">{t('appUpdatesDesc')}</p>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-slate-500 dark:text-slate-400">{t('currentVersion')}</span>
          <span className="font-semibold">{updates.currentVersion.versionName} ({updates.currentVersion.versionCode})</span>
        </div>
        {updates.manifest && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-slate-500 dark:text-slate-400">{t('latestVersion')}</span>
            <span className="font-semibold">{updates.manifest.versionName} ({updates.manifest.versionCode})</span>
          </div>
        )}
        {updates.lastChecked && (
          <p className="text-xs text-slate-400">
            {t('lastUpdateCheck')}: {new Date(updates.lastChecked).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US')}
          </p>
        )}

        <p role={updates.error ? 'alert' : 'status'} className={`text-sm ${updates.error ? 'text-red-500' : 'text-slate-500 dark:text-slate-400'}`}>
          {status}
        </p>

        {updates.manifest && (
          <div className="rounded-2xl border border-slate-900/5 bg-white/25 p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck size={16} className="text-emerald-500" />
              {t('releaseNotes')}
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {updates.manifest.releaseNotes || t('noReleaseNotes')}
            </p>
          </div>
        )}

        {updates.downloading && progress && (
          <div aria-live="polite">
            <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{t('downloadingUpdate')}</span>
              <span>{progressLabel}{progress.totalBytes > 0 ? ` · ${formatBytes(progress.downloadedBytes)} / ${formatBytes(progress.totalBytes)}` : ''}</span>
            </div>
            <progress className="h-2 w-full accent-blue-500" max={100} value={progress.percent < 0 ? undefined : progress.percent} />
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={!updates.isAndroid || !updates.repositoryConfigured || updates.checking || updates.downloading}
            onClick={() => void updates.checkForUpdates()}
            className="flex items-center gap-2 rounded-xl border border-slate-900/10 px-3 py-2 text-xs font-semibold transition hover:bg-slate-900/5 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/10"
          >
            <RefreshCw size={14} className={updates.checking ? 'animate-spin' : ''} />
            {updates.checking ? t('checkingForUpdates') : t('checkForUpdates')}
          </button>

          {updates.manifest && !updates.downloaded && (
            <button
              type="button"
              disabled={updates.downloading}
              onClick={() => void updates.downloadUpdate()}
              className="flex items-center gap-2 rounded-xl bg-blue-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={14} />
              {updates.downloading ? t('downloadingUpdate') : t('downloadUpdate')}
            </button>
          )}

          {updates.downloaded && (
            <button
              type="button"
              onClick={() => void updates.installUpdate()}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <Smartphone size={14} />
              {t('installUpdate')}
            </button>
          )}
        </div>

        {updates.installPermissionRequired && (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            <p>{t('installPermissionRequired')}</p>
            <button
              type="button"
              onClick={() => void updates.openInstallSettings()}
              className="mt-2 rounded-lg bg-amber-500/15 px-3 py-1.5 font-semibold hover:bg-amber-500/25"
            >
              {t('openInstallSettings')}
            </button>
          </div>
        )}
        {updates.downloaded && <p className="text-xs text-slate-400">{t('installApprovalNote')}</p>}
      </div>
    </section>
  );
}
