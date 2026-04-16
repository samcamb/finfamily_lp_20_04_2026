import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAllPaymentMethods } from './usePaymentMethods';
import { addMonths, format, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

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
  isOpen: boolean;
}

/**
 * Builds the list of credit card invoices for a given month-of-due-date offset.
 * Groups transactions by `invoice_date` (cash-out date) — the same logic used
 * across Lançamentos / Reports / Budgets — so the invoice page is always in
 * sync with the rest of the app.
 */
export function useCreditCardInvoices(monthOffset: number = 0) {
  const { profile } = useAuth();
  const { cards } = useAllPaymentMethods();

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['credit-card-invoices', profile?.household_id, monthOffset, cards.map(c => c.id).join(',')],
    queryFn: async () => {
      if (!profile?.household_id || cards.length === 0) return [];

      const now = new Date();
      const targetMonth = addMonths(now, monthOffset);
      const dueMonthStart = startOfMonth(targetMonth);
      const dueMonthEnd = endOfMonth(targetMonth);

      const invoicesList: CreditCardInvoice[] = [];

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

        const total = (transactions || []).reduce((sum, t) => sum + Number(t.amount), 0);

        // Determine the actual due date: from the first row's invoice_date if any,
        // otherwise compute it from the target month + dueDay.
        let dueDate: Date;
        if (transactions && transactions.length > 0 && transactions[0].invoice_date) {
          dueDate = new Date(transactions[0].invoice_date + 'T00:00:00');
        } else {
          dueDate = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), dueDay);
        }

        // Period label = month/year of the due date (cash-out month)
        const label = format(dueDate, 'MMMM yyyy', { locale: ptBR });

        // Real purchase-date period covered by this invoice:
        // closes on `closingDay` of the (dueDate.month - 1) → opens day after closing of (dueDate.month - 2)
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
          transactions: (transactions || []).map(t => ({
            ...t,
            category: t.category as { id: string; name: string; icon: string; type: 'income' | 'expense' } | null,
            profile: t.profile as { first_name: string | null } | null,
          })) as any,
          total,
          isOpen,
        });
      }

      return invoicesList;
    },
    enabled: !!profile?.household_id && cards.length > 0,
  });

  return { invoices, isLoading };
}
