import { useEffect, useId, useMemo, useRef } from 'react';
import { CalendarDays, Clock3, X } from 'lucide-react';
import type { TranslationKey } from '../lib/i18n';
import {
  calendarDateToISO,
  calendarMonthName,
  formatDate,
  formatTime,
  getCalendarDateParts,
  getCalendarMonthLength,
  pad2,
  parseISO,
  toPersianDigits,
  todayISO,
} from '../lib/date';
import type { CalendarSystem, TimeFormat } from '../types';

const ROW_HEIGHT = 44;
const WHEEL_HEIGHT = ROW_HEIGHT * 5;

interface WheelOption {
  value: number | string;
  label: string;
}

function WheelColumn({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number | string;
  options: WheelOption[];
  onChange: (value: number | string) => void;
}) {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<number | null>(null);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: selectedIndex * ROW_HEIGHT, behavior: 'auto' });
  }, [selectedIndex, options.length]);

  useEffect(() => () => {
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current);
  }, []);

  function choose(index: number, behavior: ScrollBehavior = 'smooth') {
    const clamped = Math.max(0, Math.min(options.length - 1, index));
    const option = options[clamped];
    if (!option) return;
    onChange(option.value);
    listRef.current?.scrollTo({
      top: clamped * ROW_HEIGHT,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : behavior,
    });
  }

  return (
    <div className="wheel-column min-w-0 flex-1">
      <span className="mb-1 block truncate text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </span>
      <div className="wheel-frame relative" style={{ height: WHEEL_HEIGHT }}>
        <div className="wheel-selection" aria-hidden="true" />
        <div
          ref={listRef}
          className="wheel-scroll"
          role="listbox"
          aria-label={label}
          aria-activedescendant={`${id}-option-${selectedIndex}`}
          tabIndex={0}
          onScroll={(event) => {
            if (settleTimer.current !== null) window.clearTimeout(settleTimer.current);
            const list = event.currentTarget;
            settleTimer.current = window.setTimeout(() => {
              const index = Math.max(0, Math.min(options.length - 1, Math.round(list.scrollTop / ROW_HEIGHT)));
              const option = options[index];
              if (option) onChange(option.value);
              list.scrollTo({
                top: index * ROW_HEIGHT,
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
              });
            }, 110);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Home' || event.key === 'End') {
              event.preventDefault();
              choose(
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? options.length - 1
                    : selectedIndex + (event.key === 'ArrowUp' ? -1 : 1)
              );
            }
          }}
        >
          <div className="wheel-options" style={{ paddingBlock: ROW_HEIGHT * 2 }}>
            {options.map((option, index) => (
              <button
                key={option.value}
                id={`${id}-option-${index}`}
                type="button"
                role="option"
                aria-selected={option.value === value}
                tabIndex={-1}
                className={`wheel-option ${option.value === value ? 'wheel-option-selected' : ''}`}
                onClick={() => choose(index)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function digitLabel(value: number, lang: 'en' | 'fa', width = 0) {
  const padded = width ? String(value).padStart(width, '0') : String(value);
  return lang === 'fa' ? toPersianDigits(padded) : padded;
}

export function DateWheelPicker({
  value,
  calendar,
  lang,
  t,
  onChange,
  clearable = true,
}: {
  value: string;
  calendar: CalendarSystem;
  lang: 'en' | 'fa';
  t: (key: TranslationKey) => string;
  onChange: (value: string) => void;
  clearable?: boolean;
}) {
  const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
  const match = datePattern.exec(value);
  const parsedDate = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  const isValidValue = !!parsedDate &&
    parsedDate.getFullYear() === Number(match?.[1]) &&
    parsedDate.getMonth() + 1 === Number(match?.[2]) &&
    parsedDate.getDate() === Number(match?.[3]);
  const selectedValue = isValidValue ? value : '';
  const baseDate = selectedValue || todayISO();
  const parts = getCalendarDateParts(parseISO(baseDate), calendar);
  const dayCount = getCalendarMonthLength(parts.year, parts.month, calendar);
  const selectedDay = Math.min(parts.day, dayCount);
  const currentYear = getCalendarDateParts(parseISO(todayISO()), calendar).year;
  const firstYear = Math.min(currentYear - 50, parts.year);
  const lastYear = Math.max(currentYear + 50, parts.year);
  const years = useMemo(
    () => Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index),
    [firstYear, lastYear]
  );
  const days = useMemo(() => Array.from({ length: dayCount }, (_, index) => index + 1), [dayCount]);
  const months = useMemo(
    () => Array.from({ length: 12 }, (_, index) => index + 1),
    []
  );

  function update(next: Partial<typeof parts>) {
    const year = next.year ?? parts.year;
    const month = next.month ?? parts.month;
    const maxDay = getCalendarMonthLength(year, month, calendar);
    const iso = calendarDateToISO({ year, month, day: Math.min(next.day ?? selectedDay, maxDay) }, calendar);
    if (iso) onChange(iso);
  }

  return (
    <div className="wheel-picker rounded-2xl p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-300">
          <CalendarDays size={15} className="text-blue-500" />
          <span>{selectedValue ? formatDate(selectedValue, lang, 'mdy', calendar) : t('setDate')}</span>
        </div>
        {clearable && (
          <button
            type="button"
            onClick={() => onChange(selectedValue ? '' : todayISO())}
            className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            {selectedValue ? <X size={12} /> : <CalendarDays size={12} />}
            {t(selectedValue ? 'clearDate' : 'setDate')}
          </button>
        )}
      </div>
      <div className="flex gap-1.5" dir={lang === 'fa' ? 'rtl' : 'ltr'}>
        <WheelColumn
          label={t('year')}
          value={parts.year}
          options={years.map((year) => ({ value: year, label: digitLabel(year, lang) }))}
          onChange={(year) => update({ year: Number(year) })}
        />
        <WheelColumn
          label={t('month')}
          value={parts.month}
          options={months.map((month) => ({
            value: month,
            label: calendarMonthName(month, calendar, lang),
          }))}
          onChange={(month) => update({ month: Number(month) })}
        />
        <WheelColumn
          label={t('day')}
          value={selectedDay}
          options={days.map((day) => ({ value: day, label: digitLabel(day, lang) }))}
          onChange={(day) => update({ day: Number(day) })}
        />
      </div>
    </div>
  );
}

export function TimeWheelPicker({
  value,
  lang,
  timeFormat,
  t,
  onChange,
}: {
  value: string;
  lang: 'en' | 'fa';
  timeFormat: TimeFormat;
  t: (key: TranslationKey) => string;
  onChange: (value: string) => void;
}) {
  const parsedTime = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  const currentValue = parsedTime ? value : '';
  const [rawHour, rawMinute] = (currentValue || '09:00').split(':').map(Number);
  const is24Hour = timeFormat === '24h';
  const period = rawHour >= 12 ? 'PM' : 'AM';
  const displayHour = is24Hour ? rawHour : rawHour % 12 || 12;
  const hours = useMemo(
    () => Array.from({ length: is24Hour ? 24 : 12 }, (_, index) => (is24Hour ? index : index + 1)),
    [is24Hour]
  );
  const minutes = useMemo(() => Array.from({ length: 60 }, (_, index) => index), []);

  function setTime(hour: number, minute: number, nextPeriod = period) {
    const hour24 = is24Hour ? hour : (hour % 12) + (nextPeriod === 'PM' ? 12 : 0);
    onChange(`${pad2(hour24)}:${pad2(minute)}`);
  }

  return (
    <div className="wheel-picker rounded-2xl p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-300">
          <Clock3 size={15} className="text-blue-500" />
          <span>{currentValue ? formatTime(currentValue, lang, timeFormat) : t('setTime')}</span>
        </div>
        <button
          type="button"
          onClick={() => onChange(currentValue ? '' : '09:00')}
          className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10"
        >
          {currentValue ? <X size={12} /> : <Clock3 size={12} />}
          {t(currentValue ? 'clearTime' : 'setTime')}
        </button>
      </div>
      <div className="flex gap-1.5" dir="ltr">
        <WheelColumn
          label={t('hour')}
          value={displayHour}
          options={hours.map((hour) => ({ value: hour, label: digitLabel(hour, lang, 2) }))}
          onChange={(hour) => setTime(Number(hour), rawMinute)}
        />
        <WheelColumn
          label={t('minute')}
          value={rawMinute}
          options={minutes.map((minute) => ({ value: minute, label: digitLabel(minute, lang, 2) }))}
          onChange={(minute) => setTime(displayHour, Number(minute))}
        />
        {!is24Hour && (
          <WheelColumn
            label={t('period')}
            value={period}
            options={[
              { value: 'AM', label: t('am') },
              { value: 'PM', label: t('pm') },
            ]}
            onChange={(nextPeriod) => setTime(displayHour, rawMinute, String(nextPeriod))}
          />
        )}
      </div>
    </div>
  );
}
