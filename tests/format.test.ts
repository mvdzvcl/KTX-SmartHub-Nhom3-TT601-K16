import { describe, expect, it } from 'vitest';
import {
  cn,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatMonthLabel,
} from '../src/utils/format';

describe('format utils', () => {
  describe('formatCurrency', () => {
    it('formats positive VND amounts without decimals', () => {
      const out = formatCurrency(1500000);
      expect(out).toContain('1.500.000');
      expect(out).toMatch(/₫|VND/);
    });

    it('rounds fractional amounts cleanly', () => {
      expect(formatCurrency(1234.6)).toBe(formatCurrency(1235));
      expect(formatCurrency(1234.4)).toBe(formatCurrency(1234));
    });

    it('guards against NaN and Infinity', () => {
      const zero = formatCurrency(0);
      expect(formatCurrency(Number.NaN)).toBe(zero);
      expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe(zero);
      expect(formatCurrency(Number.NEGATIVE_INFINITY)).toBe(zero);
    });
  });

  describe('formatDate', () => {
    it('returns em dash for null/undefined/empty values', () => {
      expect(formatDate(null)).toBe('—');
      expect(formatDate(undefined)).toBe('—');
      expect(formatDate('')).toBe('—');
    });

    it('formats YYYY-MM-DD directly without timezone shift', () => {
      expect(formatDate('2026-12-25')).toBe('25/12/2026');
      expect(formatDate('2026-01-01')).toBe('01/01/2026');
    });

    it('formats ISO datetime strings into dd/MM/yyyy', () => {
      expect(formatDate('2026-03-14T12:00:00Z')).toMatch(/14\/03\/2026/);
    });

    it('returns raw input for invalid date strings instead of Invalid Date', () => {
      expect(formatDate('not-a-date')).toBe('not-a-date');
    });
  });

  describe('formatDateTime', () => {
    it('returns em dash for empty values and raw string for invalid input', () => {
      expect(formatDateTime(null)).toBe('—');
      expect(formatDateTime('')).toBe('—');
      expect(formatDateTime('invalid-ts')).toBe('invalid-ts');
    });

    it('formats valid timestamps with date and time', () => {
      const result = formatDateTime('2026-12-25T08:30:00');
      expect(result).toContain('25/12/2026');
      expect(result).toContain('08:30');
    });
  });

  describe('formatMonthLabel', () => {
    it('formats YYYY-M and YYYY-MM consistently', () => {
      expect(formatMonthLabel('2026-1')).toBe('Tháng 01/2026');
      expect(formatMonthLabel('2026-12')).toBe('Tháng 12/2026');
      expect(formatMonthLabel(' 2026-09 ')).toBe('Tháng 09/2026');
    });

    it('returns em dash for null/empty and passthrough for non-matching strings', () => {
      expect(formatMonthLabel(null)).toBe('—');
      expect(formatMonthLabel('')).toBe('—');
      expect(formatMonthLabel('Q4-2026')).toBe('Q4-2026');
    });
  });

  describe('cn', () => {
    it('joins truthy class names and skips falsy values', () => {
      expect(cn('a', false, null, undefined, '', 'b', 'c')).toBe('a b c');
    });
  });
});
