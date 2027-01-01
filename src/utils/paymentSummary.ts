import { todayVN } from './calendar';

type Payment = { status: string; paidAt?: string | null; totalAmount: number };

export function summarizePaymentsForMonth(invoices: Payment[], month: string) {
  let monthlyCollected = 0;
  let paidCount = 0;
  let missingPaidDateCount = 0;
  for (const invoice of invoices) {
    if (invoice.status !== 'paid') continue;
    const date = invoice.paidAt ? new Date(invoice.paidAt) : null;
    if (!date || !Number.isFinite(date.getTime())) {
      missingPaidDateCount++;
      continue;
    }
    if (todayVN(date).slice(0, 7) !== month) continue;
    monthlyCollected += Number.isFinite(invoice.totalAmount) ? invoice.totalAmount : 0;
    paidCount++;
  }
  return { monthlyCollected, paidCount, missingPaidDateCount };
}
