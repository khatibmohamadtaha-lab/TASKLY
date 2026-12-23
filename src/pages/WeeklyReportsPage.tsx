import { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { jsPDF as JsPDFDocument } from 'jspdf';
import { useStore } from '../lib/store';
import { PageHeader } from '../components/ui';
import { DateWheelPicker } from '../components/WheelPicker';
import { formatDate, isoOf, parseISO, toPersianDigits, weekdayNames } from '../lib/date';
import type { Task } from '../types';

function localDateValue(date: Date) {
  return isoOf(date);
}

function localDateFromTimestamp(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : localDateValue(date);
}

function weekBounds(dateValue: string, weekStart: number): [Date, Date] {
  const start = parseISO(dateValue);
  const offset = (start.getDay() - weekStart + 7) % 7;
  start.setDate(start.getDate() - offset);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return [start, end];
}

function inRange(value: string | null | undefined, start: string, end: string) {
  return !!value && value >= start && value <= end;
}

function loadFont(doc: JsPDFDocument, path: string, name: string, style: string) {
  return fetch(path)
    .then((response) => {
      if (!response.ok) throw new Error(`Unable to load PDF font (${response.status})`);
      return response.arrayBuffer();
    })
    .then((buffer) => {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      doc.addFileToVFS(`${name}.ttf`, btoa(binary));
      doc.addFont(`${name}.ttf`, 'Vazirmatn', style);
    });
}

export function WeeklyReportsPage() {
  const { t, data, lang, pushToast } = useStore();
  const [selectedDate, setSelectedDate] = useState(localDateValue(new Date()));
  const [start, end] = useMemo(() => weekBounds(selectedDate, data.settings.weekStart), [selectedDate, data.settings.weekStart]);
  const startIso = localDateValue(start);
  const endIso = localDateValue(end);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const iso = localDateValue(date);
    const due = data.tasks.filter((task) => task.dueDate === iso).length;
    const completed = data.tasks.filter((task) => localDateFromTimestamp(task.completedAt) === iso).length;
    const created = data.tasks.filter((task) => localDateFromTimestamp(task.createdAt) === iso).length;
    return { date, iso, due, completed, created };
  }), [data.tasks, start]);

  const reportTasks = useMemo(() => data.tasks.filter((task) =>
    inRange(task.dueDate, startIso, endIso) ||
    inRange(localDateFromTimestamp(task.createdAt), startIso, endIso) ||
    inRange(localDateFromTimestamp(task.completedAt), startIso, endIso)
  ), [data.tasks, startIso, endIso]);
  const completed = reportTasks.filter((task) =>
    inRange(localDateFromTimestamp(task.completedAt), startIso, endIso) ||
    (task.completed && !task.completedAt && inRange(task.dueDate, startIso, endIso))
  ).length;
  const pending = reportTasks.filter((task) => !task.completed).length;
  const overdue = reportTasks.filter((task) => !task.completed && task.dueDate && task.dueDate < isoOf(new Date())).length;
  const percent = reportTasks.length ? Math.round((completed / reportTasks.length) * 100) : 0;
  const number = (value: number) => lang === 'fa' ? toPersianDigits(value) : String(value);
  const dateLabel = (date: Date) => formatDate(localDateValue(date), lang, data.settings.dateFormat, data.settings.calendar);

  async function downloadPdf() {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
      const fontRoot = `${import.meta.env.BASE_URL}fonts/`;
      await Promise.all([
        loadFont(doc, `${fontRoot}Vazirmatn-Regular.ttf`, 'Vazirmatn-Regular', 'normal'),
        loadFont(doc, `${fontRoot}Vazirmatn-Bold.ttf`, 'Vazirmatn-Bold', 'bold'),
      ]);
      doc.setFont('Vazirmatn', 'normal');
      doc.setR2L(lang === 'fa');
      const rightToLeft = lang === 'fa';
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 16;
      const contentWidth = pageWidth - margin * 2;
      const align = rightToLeft ? 'right' : 'left';
      const textX = rightToLeft ? pageWidth - margin : margin;
      const write = (value: string, x: number, y: number, size = 10, style = 'normal') => {
        doc.setFont('Vazirmatn', style);
        doc.setFontSize(size);
        doc.text(value, x, y, { align });
      };

      doc.setFillColor(16, 33, 62);
      doc.roundedRect(margin, 14, contentWidth, 34, 4, 4, 'F');
      doc.setTextColor(255, 255, 255);
      write('TASKLY', textX, 26, 19, 'bold');
      write(lang === 'fa' ? 'گزارش هفتگی' : 'WEEKLY REPORT', textX, 34, 10, 'normal');
      doc.setFont('Vazirmatn', 'normal');
      doc.setFontSize(8);
      doc.text('KHATIB GROUP', rightToLeft ? margin : pageWidth - margin, 42, {
        align: rightToLeft ? 'left' : 'right',
      });

      doc.setTextColor(33, 42, 58);
      write(`${t('weekRange')}: ${dateLabel(start)} – ${dateLabel(end)}`, textX, 60, 11, 'bold');

      const stats = [
        [t('totalTasks'), reportTasks.length, [60, 117, 230]],
        [t('completed'), completed, [26, 163, 118]],
        [t('pending'), pending, [229, 157, 36]],
        [t('overdue'), overdue, [220, 75, 86]],
        [t('completionRate'), percent, [16, 151, 196]],
      ] as const;
      const gap = 3;
      const cardWidth = (contentWidth - gap * (stats.length - 1)) / stats.length;
      stats.forEach(([label, value, color], index) => {
        const x = margin + index * (cardWidth + gap);
        doc.setFillColor(color[0], color[1], color[2]);
        doc.roundedRect(x, 68, cardWidth, 23, 3, 3, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('Vazirmatn', 'bold');
        doc.setFontSize(13);
        doc.text(`${number(value)}${label === t('completionRate') ? '%' : ''}`, x + cardWidth / 2, 78, { align: 'center' });
        doc.setFont('Vazirmatn', 'normal');
        doc.setFontSize(7);
        doc.text(label, x + cardWidth / 2, 85, { align: 'center', maxWidth: cardWidth - 2 });
      });

      doc.setTextColor(33, 42, 58);
      write(t('dailyActivity'), textX, 103, 13, 'bold');
      let y = 110;
      const dayColumns = rightToLeft
        ? [pageWidth - margin, pageWidth - margin - contentWidth * 0.38, pageWidth - margin - contentWidth * 0.62, margin]
        : [margin, margin + contentWidth * 0.38, margin + contentWidth * 0.62, pageWidth - margin];
      doc.setFillColor(237, 242, 248);
      doc.rect(margin, y - 5, contentWidth, 10, 'F');
      write(t('day'), dayColumns[0], y + 1, 8, 'bold');
      doc.setFont('Vazirmatn', 'bold');
      doc.setFontSize(8);
      doc.text(t('dailyDue'), dayColumns[1], y + 1, { align: 'center' });
      doc.text(t('dailyCompleted'), dayColumns[2], y + 1, { align: 'center' });
      doc.text(t('dailyCreated'), dayColumns[3], y + 1, { align: rightToLeft ? 'left' : 'right' });
      y += 11;
      days.forEach((day, index) => {
        if (index % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y - 5, contentWidth, 10, 'F');
        }
        write(`${weekdayNames(lang)[day.date.getDay()]} · ${dateLabel(day.date)}`, dayColumns[0], y + 1, 8);
        doc.setFont('Vazirmatn', 'normal');
        doc.setFontSize(8);
        doc.text(number(day.due), dayColumns[1], y + 1, { align: 'center' });
        doc.text(number(day.completed), dayColumns[2], y + 1, { align: 'center' });
        doc.text(number(day.created), dayColumns[3], y + 1, { align: rightToLeft ? 'left' : 'right' });
        y += 10;
      });

      y += 5;
      const columns = rightToLeft
        ? { title: pageWidth - margin, priority: margin + contentWidth * 0.48, category: margin + contentWidth * 0.27, status: margin }
        : { title: margin, priority: margin + contentWidth * 0.53, category: margin + contentWidth * 0.72, status: pageWidth - margin };
      const drawTaskTableHeader = () => {
        write(t('reportTasks'), textX, y, 13, 'bold');
        y += 7;
        doc.setFillColor(237, 242, 248);
        doc.rect(margin, y - 5, contentWidth, 10, 'F');
        write(t('title'), columns.title, y + 1, 8, 'bold');
        doc.setFont('Vazirmatn', 'bold');
        doc.setFontSize(8);
        doc.text(t('priority'), columns.priority, y + 1, { align: 'center' });
        doc.text(t('category'), columns.category, y + 1, { align: 'center' });
        doc.text(t('reportStatus'), columns.status, y + 1, { align: rightToLeft ? 'left' : 'right' });
        y += 10;
      };
      drawTaskTableHeader();

      for (const task of reportTasks) {
        const titleLines = doc.splitTextToSize(task.title, contentWidth * 0.42) as string[];
        const rowHeight = Math.max(9, titleLines.length * 4.5 + 3);
        if (y + rowHeight > 277) {
          doc.addPage();
          y = 20;
          doc.setTextColor(33, 42, 58);
          drawTaskTableHeader();
        }
        doc.setDrawColor(224, 230, 238);
        doc.line(margin, y + rowHeight - 2, pageWidth - margin, y + rowHeight - 2);
        doc.setFont('Vazirmatn', 'normal');
        doc.setFontSize(8);
        doc.text(titleLines, columns.title, y + 2, { align, maxWidth: contentWidth * 0.42 });
        doc.text(t(task.priority), columns.priority, y + 2, { align: 'center' });
        const category = data.categories.find((item) => item.id === task.categoryId);
        doc.text(category ? (lang === 'fa' ? category.nameFa : category.name) : '—', columns.category, y + 2, {
          align: 'center',
          maxWidth: contentWidth * 0.2,
        });
        doc.text(task.completed ? t('completed') : t('pending'), columns.status, y + 2, {
          align: rightToLeft ? 'left' : 'right',
          maxWidth: contentWidth * 0.16,
        });
        y += rowHeight;
      }
      if (reportTasks.length === 0) write(t('reportEmpty'), textX, y + 4, 9);

      for (let page = 1; page <= doc.getNumberOfPages(); page++) {
        doc.setPage(page);
        doc.setTextColor(120, 132, 149);
        doc.setFont('Vazirmatn', 'normal');
        doc.setFontSize(8);
        doc.text('TASKLY · KHATIB GROUP', pageWidth / 2, 289, { align: 'center' });
        doc.text(`${number(page)} / ${number(doc.getNumberOfPages())}`, pageWidth - margin, 289, { align: 'right' });
      }
      const filename = `taskly-weekly-report-${startIso}-to-${endIso}.pdf`;
      if (Capacitor.isNativePlatform()) {
        const [, base64] = doc.output('datauristring').split(',', 2);
        if (!base64) throw new Error('Unable to encode weekly report PDF');
        const file = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache });
        await Share.share({
          title: t('weeklyReports'),
          dialogTitle: t('downloadPdf'),
          files: [file.uri],
        });
      } else {
        doc.save(filename);
      }
      pushToast(t(Capacitor.isNativePlatform() ? 'reportReadyToShare' : 'reportDownloaded'), 'success');
    } catch (error) {
      console.error('Unable to generate weekly report', error);
      pushToast(t('reportError'), 'error');
    }
  }

  return (
    <div>
      <PageHeader title={t('weeklyReports')} subtitle={t('weeklyReportsDesc')} />
      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="w-full max-w-lg">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t('selectWeek')}
            </span>
            <DateWheelPicker
              value={selectedDate}
              calendar={data.settings.calendar}
              lang={lang}
              t={t}
              clearable={false}
              onChange={setSelectedDate}
            />
          </div>
          <button
            type="button"
            onClick={downloadPdf}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:brightness-110 active:scale-95"
          >
            <Download size={16} />
            {t('downloadPdf')}
          </button>
        </div>

        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-blue-500/10 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/12 text-blue-500">
            <FileText size={19} />
          </div>
          <div>
            <p className="text-sm font-semibold">{t('weekRange')}</p>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{dateLabel(start)} – {dateLabel(end)}</p>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            [t('totalTasks'), reportTasks.length],
            [t('completed'), completed],
            [t('pending'), pending],
            [t('overdue'), overdue],
            [t('completionRate'), `${percent}%`],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border border-white/40 bg-white/25 p-4 dark:border-white/5 dark:bg-white/[0.03]">
              <p className="text-2xl font-bold tracking-tight">{typeof value === 'number' ? number(value) : value}</p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          ))}
        </div>

        <h2 className="mb-3 text-base font-semibold">{t('dailyActivity')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-start text-sm">
            <thead>
              <tr className="border-b border-slate-900/10 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="px-3 py-2 text-start font-semibold">{t('day')}</th>
                <th className="px-3 py-2 text-start font-semibold">{t('dailyDue')}</th>
                <th className="px-3 py-2 text-start font-semibold">{t('dailyCompleted')}</th>
                <th className="px-3 py-2 text-start font-semibold">{t('dailyCreated')}</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.iso} className="border-b border-slate-900/5 last:border-0 dark:border-white/5">
                  <td className="px-3 py-3 font-medium">{weekdayNames(lang)[day.date.getDay()]} · {dateLabel(day.date)}</td>
                  <td className="px-3 py-3">{number(day.due)}</td>
                  <td className="px-3 py-3">{number(day.completed)}</td>
                  <td className="px-3 py-3">{number(day.created)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mb-3 mt-7 text-base font-semibold">{t('reportTasks')}</h2>
        <div className="space-y-2">
          {reportTasks.length ? reportTasks.map((task: Task) => {
            const category = data.categories.find((item) => item.id === task.categoryId);
            return (
              <div key={task.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-900/5 bg-white/20 px-3 py-2.5 dark:border-white/5 dark:bg-white/[0.03]">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{task.title}</span>
                <span className="rounded-full bg-slate-900/5 px-2 py-1 text-xs dark:bg-white/10">{t(task.priority)}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{category ? (lang === 'fa' ? category.nameFa : category.name) : '—'}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{task.completed ? t('completed') : t('pending')}</span>
              </div>
            );
          }) : <p className="rounded-xl bg-slate-900/5 px-4 py-6 text-center text-sm text-slate-500 dark:bg-white/5 dark:text-slate-400">{t('reportEmpty')}</p>}
        </div>
      </section>
    </div>
  );
}
