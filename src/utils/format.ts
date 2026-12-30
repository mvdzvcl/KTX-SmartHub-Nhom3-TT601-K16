import { isValidIsoDate } from './dormValidation';

export function formatCurrency(amount: number): string {
  const rounded = Number.isFinite(amount) ? Math.round(amount) : 0;
  const safeAmount = rounded === 0 ? 0 : rounded;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr || typeof dateStr !== 'string') return '—';
  const trimmed = dateStr.trim();
  if (!trimmed) return '—';
  // Handle YYYY-MM-DD directly to avoid timezone shift
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateMatch) {
    if (!isValidIsoDate(trimmed)) return '—';
    return `${isoDateMatch[3]}/${isoDateMatch[2]}/${isoDateMatch[1]}`;
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr || typeof dateStr !== 'string') return '—';
  const trimmed = dateStr.trim();
  if (!trimmed) return '—';
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatMonthLabel(monthStr?: string | null): string {
  if (!monthStr || typeof monthStr !== 'string') return '—';
  const trimmed = monthStr.trim();
  if (!trimmed) return '—';
  const match = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const monthNum = parseInt(match[2], 10);
    if (year < 1900 || year > 2100 || monthNum < 1 || monthNum > 12) {
      return '—';
    }
    return `Tháng ${String(monthNum).padStart(2, '0')}/${match[1]}`;
  }
  return trimmed;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
