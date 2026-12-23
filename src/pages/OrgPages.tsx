import { useMemo, useState } from 'react';
import { FolderKanban, Plus, Tags } from 'lucide-react';
import { useStore } from '../lib/store';
import { ConfirmDialog, EmptyState, Field, inputCls, Modal, PageHeader } from '../components/ui';
import { cn } from '../lib/utils';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];
const ICONS = ['briefcase', 'heart', 'activity', 'book', 'star', 'home'] as const;

export function ProjectsPage() {
  const { t, data, lang, addProject, updateProject, deleteProject } = useStore();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, { total: number; done: number }>();
    for (const task of data.tasks) {
      if (!task.projectId) continue;
      const c = m.get(task.projectId) || { total: 0, done: 0 };
      c.total++;
      if (task.completed) c.done++;
      m.set(task.projectId, c);
    }
    return m;
  }, [data.tasks]);

  function openDialog(id?: string) {
    setError(null);
    if (id) {
      const p = data.projects.find((x) => x.id === id);
      if (!p) return;
      setEditingId(id);
      setName(p.name);
      setDescription(p.description);
      setColor(p.color);
    } else {
      setEditingId(null);
      setName('');
      setDescription('');
      setColor(COLORS[0]);
    }
    setOpen(true);
  }

  function save() {
    if (!name.trim()) {
      setError(t('required'));
      return;
    }
    if (editingId) updateProject(editingId, { name: name.trim(), description: description.trim(), color });
    else addProject({ name: name.trim(), description: description.trim(), color });
    setOpen(false);
  }

  return (
    <div>
      <PageHeader
        title={t('projects')}
        action={
          <button
            onClick={() => openDialog()}
            className="flex items-center gap-2 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-95"
          >
            <Plus size={16} />
            {t('newProject')}
          </button>
        }
      />

      {data.projects.length === 0 ? (
        <EmptyState icon={<FolderKanban size={26} />} title={t('noProjects')} hint={t('noProjectsHint')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.projects.map((p) => {
            const c = counts.get(p.id) || { total: 0, done: 0 };
            const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
            return (
              <div key={p.id} className="glass glass-hover cursor-pointer rounded-3xl p-5" onClick={() => openDialog(p.id)}>
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-md" style={{ background: p.color }}>
                    <FolderKanban size={19} />
                  </div>
                  <span className="rounded-full bg-slate-900/5 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                    {c.total} {t('tasks').toLowerCase()}
                  </span>
                </div>
                <h3 className="text-base font-semibold">{p.name}</h3>
                {p.description && <p className="mt-0.5 truncate text-xs text-slate-400">{p.description}</p>}
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: p.color }} />
                </div>
                <p className="mt-2 text-[11px] font-medium text-slate-400">
                  {c.done}/{c.total} · {pct}%
                </p>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? t('editProject') : t('newProject')}>
        <div className="space-y-4">
          <Field label={t('projectName')} error={error}>
            <input className={inputCls} value={name} onChange={(e) => { setName(e.target.value); setError(null); }} />
          </Field>
          <Field label={t('projectDescription')}>
            <textarea className={cn(inputCls, 'min-h-[70px] resize-y')} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('color')}</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={cn('h-8 w-8 rounded-full transition active:scale-90', color === c && 'ring-2 ring-offset-2 ring-blue-400 dark:ring-offset-slate-900')}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-between">
          {editingId && (
            <button
              onClick={() => {
                setDeleting(editingId);
                setOpen(false);
              }}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10"
            >
              {t('delete')}
            </button>
          )}
          <div className="flex-1" />
          <button onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-900/5 dark:text-slate-200 dark:hover:bg-white/10">
            {t('cancel')}
          </button>
          <button onClick={save} className="ms-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-95">
            {t('save')}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title={t('deleteProjectConfirmTitle')}
        message={t('deleteProjectConfirm')}
        confirmLabel={t('confirmDelete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteProject(deleting);
          setDeleting(null);
        }}
      />
    </div>
  );
}

export function CategoriesPage() {
  const { t, data, lang, addCategory, updateCategory, deleteCategory } = useStore();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nameFa, setNameFa] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState<string>('briefcase');
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const task of data.tasks) {
      if (!task.categoryId) continue;
      m.set(task.categoryId, (m.get(task.categoryId) || 0) + 1);
    }
    return m;
  }, [data.tasks]);

  function openDialog(id?: string) {
    setError(null);
    if (id) {
      const c = data.categories.find((x) => x.id === id);
      if (!c) return;
      setEditingId(id);
      setName(c.name);
      setNameFa(c.nameFa);
      setColor(c.color);
      setIcon(c.icon);
    } else {
      setEditingId(null);
      setName('');
      setNameFa('');
      setColor(COLORS[1]);
      setIcon('briefcase');
    }
    setOpen(true);
  }

  function save() {
    if (!name.trim() || !nameFa.trim()) {
      setError(t('categoryBothNames'));
      return;
    }
    const payload = { name: name.trim(), nameFa: nameFa.trim(), color, icon };
    if (editingId) updateCategory(editingId, payload);
    else addCategory(payload);
    setOpen(false);
  }

  return (
    <div>
      <PageHeader
        title={t('categories')}
        action={
          <button
            onClick={() => openDialog()}
            className="flex items-center gap-2 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-95"
          >
            <Plus size={16} />
            {t('newCategory')}
          </button>
        }
      />

      {data.categories.length === 0 ? (
        <EmptyState icon={<Tags size={26} />} title={t('noCategories')} hint={t('noCategoriesHint')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.categories.map((c) => (
            <div key={c.id} className="glass glass-hover cursor-pointer rounded-3xl p-5" onClick={() => openDialog(c.id)}>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-md" style={{ background: c.color }}>
                  <Tags size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-semibold">{lang === 'fa' ? c.nameFa : c.name}</h3>
                  <p className="text-xs text-slate-400">{lang === 'fa' ? c.name : c.nameFa}</p>
                </div>
                <span className="rounded-full bg-slate-900/5 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                  {counts.get(c.id) || 0}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? t('editCategory') : t('newCategory')}>
        <div className="space-y-4">
          <Field label={t('categoryName')} error={error}>
            <input className={inputCls} value={name} onChange={(e) => { setName(e.target.value); setError(null); }} dir="ltr" />
          </Field>
          <Field label={t('categoryNameFa')}>
            <input className={inputCls} value={nameFa} onChange={(e) => setNameFa(e.target.value)} dir="rtl" />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('color')}</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={cn('h-8 w-8 rounded-full transition active:scale-90', color === c && 'ring-2 ring-offset-2 ring-blue-400 dark:ring-offset-slate-900')}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('icon')}</span>
            <div className="flex flex-wrap gap-2">
              {ICONS.map((i) => (
                <button
                  key={i}
                  onClick={() => setIcon(i)}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-medium capitalize transition',
                    icon === i ? 'border-blue-500 bg-blue-500/10 text-blue-600' : 'border-slate-900/10 text-slate-500 dark:border-white/10 dark:text-slate-400'
                  )}
                >
                  {t(`icon${i.charAt(0).toUpperCase() + i.slice(1)}` as never)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-between">
          {editingId && (
            <button
              onClick={() => {
                setDeleting(editingId);
                setOpen(false);
              }}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10"
            >
              {t('delete')}
            </button>
          )}
          <div className="flex-1" />
          <button onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-900/5 dark:text-slate-200 dark:hover:bg-white/10">
            {t('cancel')}
          </button>
          <button onClick={save} className="ms-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-95">
            {t('save')}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title={t('editCategory')}
        message={t('deleteCategoryConfirm')}
        confirmLabel={t('confirmDelete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteCategory(deleting);
          setDeleting(null);
        }}
      />
    </div>
  );
}
