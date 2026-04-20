import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAllPaymentMethods } from './usePaymentMethods';
import { addMonths, format, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface InvoicePayment {
  id: string;
  amount: number;
  paid_at: string;
  source_payment_method_id: string;
  source_payment_method_type: 'bank_account' | 'wallet' | 'credit_card';
  source_name: string;
  transaction_id: string | null;
}

export interface CreditCardInvoice {
  cardId: string;
  cardName: string;
  closingDay: number;
  dueDay: number;
  period: {
    start: Date;
    end: Date;
    label: string;
  };
  dueDate: Date;
  invoiceMonth: string; // YYYY-MM-01 — first day of due month
  transactions: {
    id: string;
    amount: number;
    description: string | null;
    date: string;
    invoice_date: string;
    category_id: string | null;
    payment_method_id: string | null;
    payment_method_type: 'bank_account' | 'credit_card' | 'wallet' | null;
    installment_group_id: string | null;
    category?: {
      id: string;
      name: string;
      icon: string;
      type: 'income' | 'expense';
    } | null;
    installment_number?: number | null;
    installment_total?: number | null;
    is_paid: boolean;
    created_by_profile_id?: string | null;
    profile?: { first_name: string | null } | null;
  }[];
  total: number;
  paidAmount: number;
  /** total - paidAmount, never negative */
  remaining: number;
  isPaid: boolean;
  isOpen: boolean;
  payments: InvoicePayment[];
}

/**
 * Builds the list of credit card invoices for a given month-of-due-date offset.
 * Groups transactions by `invoice_date` (cash-out date) and matches against
 * recorded payments in `credit_card_invoice_payments`.
 */
export function useCreditCardInvoices(monthOffset: number = 0) {
  const { profile } = useAuth();
  const { cards, accounts, wallets } = useAllPaymentMethods();

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['credit-card-invoices', profile?.household_id, monthOffset, cards.map(c => c.id).join(',')],
    queryFn: async () => {
      if (!profile?.household_id || cards.length === 0) return [];

      const now = new Date();
      const targetMonth = addMonths(now, monthOffset);
      const dueMonthStart = startOfMonth(targetMonth);
      const dueMonthEnd = endOfMonth(targetMonth);
      const invoiceMonthKey = format(dueMonthStart, 'yyyy-MM-dd');

      const invoicesList: CreditCardInvoice[] = [];

      // Helper to resolve source name
      const resolveSourceName = (id: string, type: string) => {
        if (type === 'bank_account') return accounts.find(a => a.id === id)?.name || 'Conta';
        if (type === 'wallet') return wallets.find(w => w.id === id)?.name || 'Carteira';
        return 'Conta';
      };

      for (const card of cards) {
        const closingDay = card.closing_day || 1;
        const dueDay = card.due_day || 10;

        // Fetch transactions whose invoice_date falls in the selected due month
        const { data: transactions } = await supabase
          .from('transactions')
          .select(`
            id, amount, description, date, is_paid, invoice_date,
            installment_number, installment_total, installment_group_id,
            category_id, payment_method_id, payment_method_type, created_by_profile_id,
            category:categories(id, name, icon, type),
            profile:profiles!transactions_created_by_profile_id_fkey(first_name)
          `)
          .eq('household_id', profile.household_id)
          .eq('payment_method_id', card.id)
          .eq('payment_method_type', 'credit_card')
          .gte('invoice_date', format(dueMonthStart, 'yyyy-MM-dd'))
          .lte('invoice_date', format(dueMonthEnd, 'yyyy-MM-dd'))
          .order('date', { ascending: false });

        // Total = expenses minus incomes (estornos/devoluções abatem)
        const total = (transactions || []).reduce((sum, t) => {
          const isIncome = (t.category as any)?.type === 'income';
          return sum + (isIncome ? -Number(t.amount) : Number(t.amount));
        }, 0);

        // Fetch payments for this card + invoice month
        const { data: paymentsRaw } = await supabase
          .from('credit_card_invoice_payments')
          .select('id, amount_paid, paid_at, source_payment_method_id, source_payment_method_type, transaction_id')
          .eq('household_id', profile.household_id)
          .eq('card_id', card.id)
          .eq('invoice_month', invoiceMonthKey)
          .order('paid_at', { ascending: false });

        const payments: InvoicePayment[] = (paymentsRaw || []).map(p => ({
          id: p.id,
          amount: Number(p.amount_paid),
          paid_at: p.paid_at,
          source_payment_method_id: p.source_payment_method_id,
          source_payment_method_type: p.source_payment_method_type as any,
          source_name: resolveSourceName(p.source_payment_method_id, p.source_payment_method_type),
          transaction_id: p.transaction_id,
        }));

        const paidAmount = payments.reduce((s, p) => s + p.amount, 0);
        const remaining = Math.max(0, total - paidAmount);
        const isPaid = total > 0 && paidAmount >= total - 0.01;

        // Determine the actual due date
        let dueDate: Date;
        if (transactions && transactions.length > 0 && transactions[0].invoice_date) {
          dueDate = new Date(transactions[0].invoice_date + 'T00:00:00');
        } else {
          dueDate = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), dueDay);
        }

        const label = format(dueDate, 'MMMM yyyy', { locale: ptBR });

        const closingMonth = new Date(dueDate.getFullYear(), dueDate.getMonth() - 1, 1);
        const periodEnd = new Date(closingMonth.getFullYear(), closingMonth.getMonth(), closingDay);
        const periodStart = new Date(closingMonth.getFullYear(), closingMonth.getMonth() - 1, closingDay + 1);

        const isOpen = periodEnd >= now;

        invoicesList.push({
          cardId: card.id,
          cardName: card.name,
          closingDay,
          dueDay,
          period: {
            start: periodStart,
            end: periodEnd,
            label,
          },
          dueDate,
          invoiceMonth: invoiceMonthKey,
          transactions: (transactions || []).map(t => ({
            ...t,
            category: t.category as { id: string; name: string; icon: string; type: 'income' | 'expense' } | null,
            profile: t.profile as { first_name: string | null } | null,
          })) as any,
          total,
          paidAmount,
          remaining,
          isPaid,
          isOpen,
          payments,
        });
      }

      return invoicesList;
    },
    enabled: !!profile?.household_id && cards.length > 0,
  });

  return { invoices, isLoading };
}
