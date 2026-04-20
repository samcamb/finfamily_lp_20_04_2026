import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';
import { startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths, addMonths, addYears, format } from 'date-fns';

export type PeriodFilter = 
  | 'this-month' 
  | 'last-month' 
  | 'year' 
  | 'next-month' 
  | 'next-3-months' 
  | 'next-year' 
  | 'custom'
  | 'all';

export interface Transaction {
  id: string;
  amount: number;
  description: string | null;
  date: string;
  invoice_date: string;
  category_id: string | null;
  household_id: string;
  created_by_profile_id: string | null;
  acted_by_admin_id: string | null;
  receipt_url: string | null;
  payment_method_id: string | null;
  payment_method_type: 'bank_account' | 'credit_card' | 'wallet' | null;
  created_at: string;
  updated_at: string;
  // New fields
  installment_number: number | null;
  installment_total: number | null;
  installment_group_id: string | null;
  is_paid: boolean;
  is_transfer: boolean;
  linked_transfer_id: string | null;
  category?: {
    id: string;
    name: string;
    icon: string;
    type: 'income' | 'expense';
  } | null;
  profile?: {
    id: string;
    first_name: string | null;
    avatar_url: string | null;
  } | null;
}

export interface TransactionFilters {
  period: PeriodFilter;
  memberId?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
}

function getDateRange(period: PeriodFilter, startDate?: string, endDate?: string): { start: string; end: string } | null {
  const now = new Date();
  
  switch (period) {
    case 'this-month':
      return {
        start: format(startOfMonth(now), 'yyyy-MM-dd'),
        end: format(endOfMonth(now), 'yyyy-MM-dd')
      };
    case 'last-month':
      const lastMonth = subMonths(now, 1);
      return {
        start: format(startOfMonth(lastMonth), 'yyyy-MM-dd'),
        end: format(endOfMonth(lastMonth), 'yyyy-MM-dd')
      };
    case 'year':
      return {
        start: format(startOfYear(now), 'yyyy-MM-dd'),
        end: format(endOfYear(now), 'yyyy-MM-dd')
      };
    case 'next-month':
      const nextMonth = addMonths(now, 1);
      return {
        start: format(startOfMonth(nextMonth), 'yyyy-MM-dd'),
        end: format(endOfMonth(nextMonth), 'yyyy-MM-dd')
      };
    case 'next-3-months':
      return {
        start: format(startOfMonth(addMonths(now, 1)), 'yyyy-MM-dd'),
        end: format(endOfMonth(addMonths(now, 3)), 'yyyy-MM-dd')
      };
    case 'next-year':
      const nextYear = addYears(now, 1);
      return {
        start: format(startOfYear(nextYear), 'yyyy-MM-dd'),
        end: format(endOfYear(nextYear), 'yyyy-MM-dd')
      };
    case 'custom':
      if (startDate && endDate) {
        return { start: startDate, end: endDate };
      }
      return null;
    case 'all':
      return null; // No date filter
  }
}

export function useTransactions(filters: TransactionFilters) {
  const { user } = useAuth();
  const { effectiveHouseholdId, effectiveProfileId, actedByAdminId, isImpersonating } = useEffectiveHousehold();
  const { isChild, canViewPaymentMethod } = usePermissions();
  const queryClient = useQueryClient();
  const dateRange = getDateRange(filters.period, filters.startDate, filters.endDate);

  const { data: transactions = [], isLoading, error } = useQuery({
    queryKey: ['transactions', effectiveHouseholdId, filters, isChild],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      let query = supabase
        .from('transactions')
        .select(`
          *,
          category:categories(id, name, icon, type),
          profile:profiles!transactions_created_by_profile_id_fkey(id, first_name, avatar_url)
        `)
        .eq('household_id', effectiveHouseholdId);

      // Apply date filters by invoice_date (cash-flow impact date)
      if (dateRange) {
        query = query.gte('invoice_date', dateRange.start).lte('invoice_date', dateRange.end);
      }

      query = query.order('invoice_date', { ascending: false }).order('created_at', { ascending: false });

      if (filters.memberId) {
        query = query.eq('created_by_profile_id', filters.memberId);
      }

      if (filters.categoryId) {
        query = query.eq('category_id', filters.categoryId);
      }

      const { data, error } = await query;
      
      if (error) throw error;
      
      let result = data as Transaction[];
      
      // If user is a child (and not impersonating), filter by viewable payment methods
      if (isChild && user?.id && !isImpersonating) {
        result = result.filter(t => {
          if (!t.payment_method_type || !t.payment_method_id) return true;
          return canViewPaymentMethod(t.payment_method_type, t.payment_method_id);
        });
      }
      
      return result;
    },
    enabled: !!effectiveHouseholdId
  });

  const createTransaction = useMutation({
    mutationFn: async (transaction: {
      amount: number;
      description?: string;
      date: string;
      category_id?: string;
      receipt_url?: string;
      payment_method_id?: string;
      payment_method_type?: 'bank_account' | 'credit_card' | 'wallet';
      is_paid?: boolean;
      installment_total?: number;
    }) => {
      if (!effectiveHouseholdId) {
        throw new Error('User not associated with a household');
      }

      const { installment_total, ...baseTransaction } = transaction;

      // If installments are requested
      if (installment_total && installment_total > 1) {
        const installmentGroupId = crypto.randomUUID();
        const transactions = [];
        const baseDate = new Date(transaction.date);

        for (let i = 0; i < installment_total; i++) {
          const installmentDate = new Date(baseDate);
          installmentDate.setMonth(installmentDate.getMonth() + i);
          
          transactions.push({
            ...baseTransaction,
            household_id: effectiveHouseholdId,
            created_by_profile_id: effectiveProfileId,
            acted_by_admin_id: actedByAdminId,
            installment_number: i + 1,
            installment_total,
          installment_group_id: installmentGroupId,
            date: installmentDate.toISOString().split('T')[0],
            // Credit card installments stay unpaid until the consolidated invoice is paid
            // (this restores the card's available limit when the invoice is settled).
            is_paid: transaction.payment_method_type === 'credit_card'
              ? false
              : (i === 0 ? (transaction.is_paid ?? true) : false),
          });
        }

        const { data, error } = await supabase
          .from('transactions')
          .insert(transactions)
          .select();
        
        if (error) throw error;
        return data[0];
      }

      const { data, error } = await supabase
        .from('transactions')
        .insert({
          ...baseTransaction,
          household_id: effectiveHouseholdId,
          created_by_profile_id: effectiveProfileId,
          acted_by_admin_id: actedByAdminId,
          // Credit card purchases are unpaid until the invoice is paid; this is what
          // makes the available limit shrink and recover correctly.
          is_paid: transaction.payment_method_type === 'credit_card'
            ? false
            : (transaction.is_paid ?? true),
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
    }
  });

  const updateTransaction = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Transaction> & { id: string }) => {
      const patch: any = { ...updates };
      if (actedByAdminId) patch.acted_by_admin_id = actedByAdminId;
      const { data, error } = await supabase
        .from('transactions')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
    }
  });

  const updateInstallmentGroup = useMutation({
    mutationFn: async ({ groupId, patch }: { groupId: string; patch: Partial<Transaction> }) => {
      const fullPatch: any = { ...patch };
      if (actedByAdminId) fullPatch.acted_by_admin_id = actedByAdminId;
      const { data, error } = await supabase
        .from('transactions')
        .update(fullPatch)
        .eq('installment_group_id', groupId)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
    }
  });

  const deleteTransaction = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
    }
  });

  // Calculate summaries — REALIZED values only (is_paid=true and not a transfer).
  // Pending items appear in the list but never inflate Income/Expense/Balance KPIs.
  // For credit cards, individual purchases are NOT counted (cartão's cash-flow is
  // accounted for by invoice payments, not by purchases).
  const summary = transactions.reduce(
    (acc, t) => {
      if (!t.is_paid) return acc;
      if (t.is_transfer) return acc;
      if (t.payment_method_type === 'credit_card') return acc;
      const amount = Number(t.amount);
      if (t.category?.type === 'income') {
        acc.income += amount;
      } else {
        acc.expense += amount;
      }
      return acc;
    },
    { income: 0, expense: 0 }
  );

  return {
    transactions,
    isLoading,
    error,
    summary: {
      ...summary,
      balance: summary.income - summary.expense
    },
    createTransaction,
    updateTransaction,
    updateInstallmentGroup,
    deleteTransaction
  };
}
