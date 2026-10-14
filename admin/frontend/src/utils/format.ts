// Wspólne formatowanie dat i kwot w panelu (API zwraca "19:00:00" i ISO).

export function formatTime(value?: string | null) {
  if (!value) return '';
  return value.slice(0, 5);
}

export function formatDate(value?: string | null, withWeekday = false) {
  if (!value) return '';
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return date.toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withWeekday ? { weekday: 'short' } : {}),
  });
}

export function formatDateTime(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatMoney(value?: number | null, currency = 'PLN') {
  if (value === null || value === undefined) return '—';
  return `${value.toLocaleString('pl-PL', { maximumFractionDigits: 2 })} ${currency}`;
}

export function hoursUntil(value?: string | null) {
  if (!value) return null;
  return Math.round((new Date(value).getTime() - Date.now()) / 36e5);
}

export function relativeDeadline(value?: string | null) {
  const hours = hoursUntil(value);
  if (hours === null) return '';
  if (hours < 0) return 'termin minął';
  if (hours < 24) return `za ${hours} h`;
  const days = Math.round(hours / 24);
  return `za ${days} ${days === 1 ? 'dzień' : 'dni'}`;
}

export function todayIso() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// Odmiana polska: 1 miejsce, 2–4 miejsca, 5+ miejsc (z wyjątkiem 12–14).
export function plural(count: number, one: string, few: string, many: string) {
  if (count === 1) return one;
  const mod10 = count % 10;
  const mod100 = count % 100;
  return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
}
