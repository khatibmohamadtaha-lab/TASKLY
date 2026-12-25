import { useRef, useState } from 'react';
import { ShieldCheck, UploadCloud, LockKeyhole, PackageCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHeader, SectionHeader } from '../components/ui';

export function CreatorConsolePage() {
  const { t } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  return (
    <div>
      <PageHeader title={t('creatorConsole')} />
      <section className="glass mb-6 rounded-3xl border border-emerald-500/20 p-6">
        <div className="mb-3 flex items-center gap-3">
          <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-500"><ShieldCheck size={22} /></div>
          <div>
            <h2 className="font-bold">{t('creatorEdition')}</h2>
            <p className="text-xs text-slate-500">{t('creatorEditionDesc')}</p>
          </div>
        </div>
        <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{t('creatorSecurityNotice')}</p>
      </section>

      <section className="glass mb-6 rounded-3xl p-6">
        <SectionHeader title={t('publishUpdate')} />
        <div className="rounded-2xl border border-dashed border-slate-400/40 p-5 text-center">
          <UploadCloud className="mx-auto mb-3 text-blue-500" size={30} />
          <p className="mb-2 text-sm font-semibold">{t('selectApk')}</p>
          <input ref={inputRef} type="file" accept=".apk,application/vnd.android.package-archive" className="hidden" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} />
          <button type="button" onClick={() => inputRef.current?.click()} className="rounded-xl bg-blue-500 px-4 py-2 text-xs font-semibold text-white">{t('chooseFile')}</button>
          {selectedFile && <p className="mt-3 break-all text-xs text-slate-500">{selectedFile.name} · {(selectedFile.size / 1024 / 1024).toFixed(1)} MB</p>}
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-amber-500/10 p-4 text-xs leading-6 text-amber-700 dark:text-amber-300">
          <LockKeyhole size={18} className="mt-1 shrink-0" />
          <p>{t('publisherNotConfigured')}</p>
        </div>
        <button type="button" disabled className="mt-4 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-400/30 px-4 py-3 text-sm font-semibold text-slate-500">
          <PackageCheck size={17} />{t('publishUpdate')}
        </button>
      </section>
      <p className="text-xs leading-6 text-slate-400">{t('creatorConsoleLocalOnly')}</p>
    </div>
  );
}
