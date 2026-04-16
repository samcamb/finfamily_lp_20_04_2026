/**
 * Calculate the invoice due date for a credit card transaction.
 * Mirror of the SQL function `calculate_invoice_date`.
 *
 * Rule: if purchase day >= closing_day, the expense goes into the next month's invoice.
 * The cash-out date is the due_day of that invoice month.
 */
export function calculateInvoiceDate(
  paymentMethodType: 'bank_account' | 'credit_card' | 'wallet' | null | undefined,
  closingDay: number | null | undefined,
  dueDay: number | null | undefined,
  date: string
): string {
  if (paymentMethodType !== 'credit_card' || !closingDay || !dueDay) {
    return date;
  }

  const d = new Date(date + 'T00:00:00');
  const day = d.getDate();
  const targetMonth = new Date(d.getFullYear(), d.getMonth(), 1);

  if (day >= closingDay) {
    targetMonth.setMonth(targetMonth.getMonth() + 1);
  }

  const invoice = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), dueDay);
  return invoice.toISOString().split('T')[0];
}
