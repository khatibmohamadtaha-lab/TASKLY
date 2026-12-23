import type { Lang } from './i18n';
import {
  isValidJalaaliDate,
  jalaaliMonthLength,
  toGregorian as fromJalaali,
  toJalaali as toJalaaliParts,
} from 'jalaali-js';
import type { CalendarSystem, TimeFormat } from '../types';

const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_FA = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_FA = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
const JALALI_MONTHS_EN = ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'];

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(s: string | number): string {
  return String(s).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function isoOf(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function addMonthsClamped(d: Date, n: number, anchorDay = d.getDate()): Date {
  const c = new Date(d);
  c.setDate(1);
  c.setMonth(c.getMonth() + n);
  const lastDay = new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate();
  c.setDate(Math.min(anchorDay, lastDay));
  return c;
}

export function toJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const { jy, jm, jd } = toJalaaliParts(gy, gm, gd);
  return [jy, jm, jd];
}

const JALALI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

export interface CalendarDateParts {
  year: number;
  month: number;
  day: number;
}

export function getCalendarDateParts(date: Date, calendar: CalendarSystem): CalendarDateParts {
  if (calendar === 'persian') {
    const { jy, jm, jd } = toJalaaliParts(date);
    return { year: jy, month: jm, day: jd };
  }
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

export function getCalendarMonthLength(year: number, month: number, calendar: CalendarSystem): number {
  if (calendar === 'persian') return jalaaliMonthLength(year, month);
  return new Date(year, month, 0).getDate();
}

export function calendarDateToISO(parts: CalendarDateParts, calendar: CalendarSystem): string | null {
  const { year, month, day } = parts;
  if (![year, month, day].every(Number.isInteger) || month < 1 || month > 12) return null;
  if (calendar === 'persian') {
    if (!isValidJalaaliDate(year, month, day)) return null;
    const { gy, gm, gd } = fromJalaali(year, month, day);
    return isoOf(new Date(gy, gm - 1, gd));
  }
  if (day < 1 || day > getCalendarMonthLength(year, month, calendar)) return null;
  return isoOf(new Date(year, month - 1, day));
}

export function startOfCalendarMonth(date: Date, calendar: CalendarSystem): Date {
  const parts = getCalendarDateParts(date, calendar);
  const iso = calendarDateToISO({ ...parts, day: 1 }, calendar);
  if (!iso) throw new RangeError(`Unsupported ${calendar} calendar month`);
  return parseISO(iso);
}

export function addCalendarMonths(date: Date, amount: number, calendar: CalendarSystem): Date {
  const parts = getCalendarDateParts(date, calendar);
  const monthIndex = parts.year * 12 + parts.month - 1 + amount;
  const year = Math.floor(monthIndex / 12);
  const month = monthIndex - year * 12 + 1;
  const day = Math.min(parts.day, getCalendarMonthLength(year, month, calendar));
  const iso = calendarDateToISO({ year, month, day }, calendar);
  if (!iso) throw new RangeError(`Unsupported ${calendar} calendar date`);
  return parseISO(iso);
}

export function calendarMonthName(month: number, calendar: CalendarSystem, lang: Lang): string {
  if (calendar === 'persian') return lang === 'fa' ? JALALI_MONTHS[month - 1] : JALALI_MONTHS_EN[month - 1];
  return lang === 'fa' ? MONTHS_FA[month - 1] : MONTHS_EN[month - 1];
}

export function formatDate(
  iso: string,
  lang: Lang,
  format: 'mdy' | 'dmy' | 'iso' = 'mdy',
  calendar: CalendarSystem = lang === 'fa' ? 'persian' : 'gregorian'
): string {
  const d = parseISO(iso);
  const parts = getCalendarDateParts(d, calendar);
  const day = lang === 'fa' ? toPersianDigits(parts.day) : String(parts.day);
  const year = lang === 'fa' ? toPersianDigits(parts.year) : String(parts.year);
  if (calendar === 'persian' || lang === 'fa') {
    if (format === 'iso') {
      const month = lang === 'fa' ? toPersianDigits(pad2(parts.month)) : pad2(parts.month);
      return `${year}-${month}-${lang === 'fa' ? toPersianDigits(pad2(parts.day)) : pad2(parts.day)}`;
    }
    return `${day} ${calendarMonthName(parts.month, calendar, lang)} ${year}`;
  }
  const month = d.getMonth() + 1;
  if (format === 'iso') return `${parts.year}-${pad2(month)}-${pad2(parts.day)}`;
  if (format === 'dmy') return `${pad2(parts.day)}/${pad2(month)}/${parts.year}`;
  return `${pad2(month)}/${pad2(parts.day)}/${parts.year}`;
}

export function formatLongDate(d: Date, lang: Lang, calendar: CalendarSystem = lang === 'fa' ? 'persian' : 'gregorian'): string {
  const parts = getCalendarDateParts(d, calendar);
  const day = lang === 'fa' ? toPersianDigits(parts.day) : String(parts.day);
  const year = lang === 'fa' ? toPersianDigits(parts.year) : String(parts.year);
  if (calendar === 'persian' || lang === 'fa') {
    return `${weekdayNames(lang)[d.getDay()]}${lang === 'fa' ? '،' : ','} ${day} ${calendarMonthName(parts.month, calendar, lang)} ${year}`;
  }
  return `${WEEKDAYS_EN[d.getDay()]}, ${MONTHS_EN[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatMonthYear(d: Date, lang: Lang, calendar: CalendarSystem = lang === 'fa' ? 'persian' : 'gregorian'): string {
  const parts = getCalendarDateParts(d, calendar);
  const year = lang === 'fa' ? toPersianDigits(parts.year) : String(parts.year);
  return `${calendarMonthName(parts.month, calendar, lang)} ${year}`;
}

export function formatTime(value: string, lang: Lang, timeFormat: TimeFormat): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return value;
  const date = new Date(2000, 0, 1, Number(match[1]), Number(match[2]));
  return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: timeFormat === '24h' ? 'h23' : 'h12',
  }).format(date);
}

export function weekdayNames(lang: Lang): string[] {
  return lang === 'fa' ? WEEKDAYS_FA : WEEKDAYS_EN;
}

export function weekdayShort(lang: Lang): string[] {
  if (lang === 'fa') return WEEKDAYS_FA.map((w) => w.slice(0, 3));
  return WEEKDAYS_EN.map((w) => w.slice(0, 3));
}

export function relativeDueLabel(iso: string, lang: Lang): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = parseISO(iso);
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return lang === 'fa' ? 'امروز' : 'Today';
  if (diff === 1) return lang === 'fa' ? 'فردا' : 'Tomorrow';
  if (diff === -1) return lang === 'fa' ? 'دیروز' : 'Yesterday';
  if (diff > 1) return lang === 'fa' ? `${toPersianDigits(diff)} روز دیگر` : `in ${diff} days`;
  return lang === 'fa' ? `${toPersianDigits(-diff)} روز پیش` : `${-diff} days ago`;
}

export function isOverdue(iso: string | null): boolean {
  if (!iso) return false;
  return iso < todayISO();
}

// Static display only — Intl may resolve differently across environments
export function jalaliFallbackLabel(d: Date): string {
  const [jy, jm, jd] = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`;
}
