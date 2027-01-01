import { describe, expect, it } from 'vitest';
import { summarizePaymentsForMonth } from '../src/utils/paymentSummary';

describe('summarizePaymentsForMonth', () => {
  it('counts old invoices when collected in the selected month, using Vietnam time', () => {
    const result = summarizePaymentsForMonth([
      { status: 'paid', paidAt: '2026-12-31T17:01:00.000Z', totalAmount: 848000 },
      { status: 'paid', paidAt: '2027-01-31T17:01:00.000Z', totalAmount: 500000 },
      { status: 'unpaid', paidAt: '2027-01-15T00:00:00.000Z', totalAmount: 200000 },
      { status: 'paid', paidAt: null, totalAmount: 100000 },
    ], '2027-01');
    expect(result).toEqual({ monthlyCollected: 848000, paidCount: 1, missingPaidDateCount: 1 });
  });
});
