import { HK_TIMEZONE } from './constants';

/**
 * Returns today's date in Hong Kong (GMT+8) as YYYY-MM-DD.
 */
export function getTodayHK(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: HK_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Returns current time in Hong Kong (GMT+8) as HH:MM.
 */
export function getNowTimeHK(): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: HK_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(new Date());
}

/**
 * Checks whether a YYYY-MM-DD date string is strictly before today in GMT+8.
 */
export function isPastDateHK(dateStr: string): boolean {
  return dateStr < getTodayHK();
}

/**
 * Validates strict YYYY-MM-DD format with 4-digit year.
 */
export function isValidDateStr(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 1970 || y > 9999) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Converts HH:MM (or HH:MM:SS) to minutes from midnight.
 */
export function timeToMinutes(t: string): number {
  const [h, m] = t.slice(0, 5).split(':').map(Number);
  return h * 60 + m;
}

/**
 * Generates time dropdown options from 00:00 to 23:45 in given step minutes.
 */
export function buildTimeOptions(stepMinutes: 15 | 30): string[] {
  const opts: string[] = [];
  for (let mins = 0; mins < 24 * 60; mins += stepMinutes) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    opts.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
  return opts;
}

/**
 * Ensures any existing :15 / :45 values stay available even when switching step back to 30m.
 */
export function buildTimeOptionsPreserving(
  stepMinutes: 15 | 30,
  preserveValues: string[]
): string[] {
  const set = new Set(buildTimeOptions(stepMinutes));
  for (const val of preserveValues) {
    if (/^\d{2}:\d{2}$/.test(val)) {
      set.add(val);
    }
  }
  return Array.from(set).sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
}

/**
 * Returns the set of slot indices that overlap with at least one other slot in the same day.
 */
export function findOverlappingIndices(
  slots: Array<{ start_time: string; end_time: string }>
): Set<number> {
  const overlaps = new Set<number>();
  for (let i = 0; i < slots.length; i++) {
    const aStart = timeToMinutes(slots[i].start_time);
    const aEnd = timeToMinutes(slots[i].end_time);
    if (aEnd <= aStart) continue;
    for (let j = i + 1; j < slots.length; j++) {
      const bStart = timeToMinutes(slots[j].start_time);
      const bEnd = timeToMinutes(slots[j].end_time);
      if (bEnd <= bStart) continue;
      if (aStart < bEnd && bStart < aEnd) {
        overlaps.add(i);
        overlaps.add(j);
      }
    }
  }
  return overlaps;
}

/**
 * Formats a YYYY-MM-DD date string with locale-aware weekday name (e.g. 周一 / 週一 / Mon).
 */
export function formatDateWithWeekday(dateStr: string, lang: string): {
  full: string;
  monthDay: string;
  weekday: string;
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const locale = lang === 'zh-TW' ? 'zh-HK' : lang === 'zh-CN' ? 'zh-CN' : 'en-US';
  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dt);
  const monthDay = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
  const full = `${dateStr} (${weekday})`;
  return { full, monthDay, weekday };
}

/**
 * Formats an ISO timestamp in GMT+8 according to active UI language.
 */
export function formatDateTimeHK(iso: string, lang: string): string {
  const locale = lang === 'zh-TW' ? 'zh-HK' : lang === 'zh-CN' ? 'zh-CN' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    timeZone: HK_TIMEZONE,
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/**
 * Formats short initials (1-2 chars) from display name.
 */
export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

/**
 * Builds YYYY-MM-DD key from calendar year/month(0-11)/day.
 */
export function toDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Generates Outlook/default mail client mailto URL with CRLF line breaks.
 * Uses full body text; UI displays a copy-text fallback hint for clients with URL length limits.
 */
export function buildMailtoUrl(subject: string, body: string): string {
  const normalizedBody = body.replace(/\r?\n/g, '\r\n');
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(normalizedBody)}`;
}
