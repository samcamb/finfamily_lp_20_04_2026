/**
 * Calculate the invoice due date for a credit card transaction.
 * Mirror of the SQL function `calculate_invoice_date`.
 *
 * Regra (referência = dia de fechamento):
 * - Compra <= closing_day → entra na fatura que FECHA nesse mês
 * - Compra >  closing_day → entra na fatura que fecha no mês seguinte (ganha prazo)
 *
 * Vencimento:
 * - Se due_day < closing_day → vence no mês seguinte ao mês de fechamento (ex: Itaú fecha 27 vence 03)
 * - Se due_day >= closing_day → vence no mesmo mês do fechamento (ex: fecha 05 vence 15)
 *
 * Validação:
 *  fecha 27 / vence 03  → compra 20/04 → 03/05 | 27/04 → 03/05 | 28/04 → 03/06 | 03/05 → 03/06
 *  fecha 05 / vence 15  → compra 03/04 → 15/04 | 06/04 → 15/05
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

  // Mês onde a fatura FECHA
  const closingMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  if (day > closingDay) {
    closingMonth.setMonth(closingMonth.getMonth() + 1);
  }

  // Mês onde a fatura VENCE
  const dueMonth = new Date(closingMonth.getFullYear(), closingMonth.getMonth(), 1);
  if (dueDay < closingDay) {
    dueMonth.setMonth(dueMonth.getMonth() + 1);
  }

  const invoice = new Date(dueMonth.getFullYear(), dueMonth.getMonth(), dueDay);
  return invoice.toISOString().split('T')[0];
}
