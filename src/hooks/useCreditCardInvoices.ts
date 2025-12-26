import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAllPaymentMethods } from './usePaymentMethods';
import { addMonths, startOfMonth, endOfMonth, format, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface CreditCardInvoice {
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
    category?: {
      name: string;
      icon: string;
    } | null;
    installment_number?: number | null;
    installment_total?: number | null;
    is_paid: boolean;
  }[];
  total: number;
  isOpen: boolean;
}

export function useCreditCardInvoices(monthOffset: number = 0) {
  const { profile } = useAuth();
  const { cards } = useAllPaymentMethods();

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['credit-card-invoices', profile?.household_id, monthOffset, cards],
    queryFn: async () => {
      if (!profile?.household_id || cards.length === 0) return [];

      const now = new Date();
      const targetMonth = addMonths(now, monthOffset);
      const invoicesList: CreditCardInvoice[] = [];

      for (const card of cards) {
        const closingDay = card.closing_day || 1;
        const dueDay = card.due_day || 10;

        // Calculate invoice period based on closing day
        // If closing day is 15, invoice covers from 16th of previous month to 15th of current month
        let periodStart: Date;
        let periodEnd: Date;

        if (targetMonth.getDate() <= closingDay) {
          // We're before closing, so we're looking at the previous cycle
          periodStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth() - 1, closingDay + 1);
          periodEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), closingDay);
        } else {
          periodStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), closingDay + 1);
          periodEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, closingDay);
        }

        // Due date is in the month after closing
        const dueDate = new Date(periodEnd.getFullYear(), periodEnd.getMonth() + 1, dueDay);

        // Fetch transactions for this card within the period
        const { data: transactions } = await supabase
          .from('transactions')
          .select(`
            id, amount, description, date, is_paid,
            installment_number, installment_total,
            category:categories(name, icon)
          `)
          .eq('household_id', profile.household_id)
          .eq('payment_method_id', card.id)
          .eq('payment_method_type', 'credit_card')
          .gte('date', format(periodStart, 'yyyy-MM-dd'))
          .lte('date', format(periodEnd, 'yyyy-MM-dd'))
          .order('date', { ascending: false });

        const total = transactions?.reduce((sum, t) => sum + Number(t.amount), 0) || 0;
        const isOpen = periodEnd >= now;

        invoicesList.push({
          cardId: card.id,
          cardName: card.name,
          closingDay,
          dueDay,
          period: {
            start: periodStart,
            end: periodEnd,
            label: format(periodEnd, 'MMMM yyyy', { locale: ptBR }),
          },
          dueDate,
          transactions: (transactions || []).map(t => ({
            ...t,
            category: t.category as { name: string; icon: string } | null,
          })),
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