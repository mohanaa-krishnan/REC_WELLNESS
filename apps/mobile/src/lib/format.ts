const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function toIstParts(iso: string) {
  const utc = new Date(iso);
  const ist = new Date(utc.getTime() + IST_OFFSET_MS);
  const hours24 = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return {
    dayName: DAYS[ist.getUTCDay()] ?? '',
    monthName: MONTHS[ist.getUTCMonth()] ?? '',
    dayNum: ist.getUTCDate(),
    year: ist.getUTCFullYear(),
    time: `${hours12}:${minutes} ${ampm}`,
  };
}

/** Formats a UTC ISO timestamp in IST, e.g. "Fri, 4 Dec 2026". */
export function formatIstDate(iso: string): string {
  const p = toIstParts(iso);
  return `${p.dayName}, ${p.dayNum} ${p.monthName} ${p.year}`;
}

/** Formats a UTC start/end range in IST, e.g. "Fri, 4 Dec · 2:00 PM – 4:00 PM IST". */
export function formatIstSlot(startIso: string, endIso: string): string {
  const s = toIstParts(startIso);
  const e = toIstParts(endIso);
  return `${s.dayName}, ${s.dayNum} ${s.monthName} · ${s.time} – ${e.time} IST`;
}

/** Formats a single UTC timestamp in IST, e.g. "4 Dec 2026, 2:00 PM IST". */
export function formatIstDateTime(iso: string): string {
  const p = toIstParts(iso);
  return `${p.dayNum} ${p.monthName} ${p.year}, ${p.time} IST`;
}

/** Formats only the IST time window, e.g. "2:00 PM – 4:00 PM IST". */
export function formatIstTimeRange(startIso: string, endIso: string): string {
  const s = toIstParts(startIso);
  const e = toIstParts(endIso);
  return `${s.time} – ${e.time} IST`;
}

/** Extracts calendar badge parts in IST for structured appointment tiles. */
export function getIstCalendarBadge(iso: string): {
  weekday: string;
  day: string;
  month: string;
} {
  const p = toIstParts(iso);
  return {
    weekday: p.dayName.toUpperCase(),
    day: String(p.dayNum),
    month: p.monthName.toUpperCase(),
  };
}

/** Formats today's date in IST, e.g. "Thu, 3 Dec 2026". */
export function formatIstToday(): string {
  return formatIstDate(new Date().toISOString());
}

/** Converts an IST local date ("YYYY-MM-DD") and time ("HH:mm") to a UTC ISO string. */
export function istDateTimeToUtcIso(dateStr: string, timeStr: string): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!dateMatch || !timeMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 0 || month > 11 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const utcMs = Date.UTC(year, month, day, hour, minute) - IST_OFFSET_MS;
  const d = new Date(utcMs);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function humanizeEnum(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => (part[0] ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}
