import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { addMonths, addWeeks, addYears, format, startOfMonth, endOfMonth } from 'date-fns';

export interface RecurringTransaction {
  id: string;
  name: string;
  amount: number;
  type: 'income' | 'expense';
  frequency: 'monthly' | 'weekly' | 'yearly';
  day_of_month: number;
  category_id: string | null;
  payment_method_type: 'bank_account' | 'credit_card' | 'wallet' | null;
  payment_method_id: string | null;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  household_id: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateRecurringData {
  name: string;
  amount: number;
  type: 'income' | 'expense';
  frequency?: 'monthly' | 'weekly' | 'yearly';
  day_of_month?: number;
  category_id?: string | null;
  payment_method_type?: 'bank_account' | 'credit_card' | 'wallet' | null;
  payment_method_id?: string | null;
  start_date?: string;
  end_date?: string | null;
}

export interface UpdateRecurringData {
  id: string;
  name?: string;
  amount?: number;
  type?: 'income' | 'expense';
  frequency?: 'monthly' | 'weekly' | 'yearly';
  day_of_month?: number;
  category_id?: string | null;
  payment_method_type?: 'bank_account' | 'credit_card' | 'wallet' | null;
  payment_method_id?: string | null;
  start_date?: string;
  end_date?: string | null;
  is_active?: boolean;
}

export interface MonthlyForecast {
  month: string;
  monthLabel: string;
  income: number;
  expenses: number;
  balance: number;
  accumulated: number;
}

export function useRecurringTransactions() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const householdId = profile?.household_id;

  const recurringQuery = useQuery({
    queryKey: ['recurring-transactions', householdId],
    queryFn: async () => {
      if (!householdId) return [];
      
      const { data, error } = await supabase
        .from('recurring_transactions')
        .select('*')
        .eq('household_id', householdId)
        .order('type', { ascending: true })
        .order('name', { ascending: true });

      if (error) throw error;
      return data as RecurringTransaction[];
    },
    enabled: !!householdId,
  });

  // Fetch future transactions (single, non-recurring) for forecast integration
  const futureTransactionsQuery = useQuery({
    queryKey: ['future-transactions', householdId],
    queryFn: async () => {
      if (!householdId) return [];
      
      const today = format(new Date(), 'yyyy-MM-dd');
      
      const { data, error } = await supabase
        .from('transactions')
        .select(`
          *,
          category:categories(id, name, icon, type)
        `)
        .eq('household_id', householdId)
        .gt('date', today)
        .order('date', { ascending: true });

      if (error) throw error;
      return data;
    },
    enabled: !!householdId,
  });

  const createRecurring = useMutation({
    mutationFn: async (data: CreateRecurringData & { created_by?: string }) => {
      if (!householdId) throw new Error('No household');
      
      const { data: result, error } = await supabase
        .from('recurring_transactions')
        .insert({
          ...data,
          household_id: householdId,
          created_by: data.created_by || profile?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-transactions', householdId] });
    },
  });

  const updateRecurring = useMutation({
    mutationFn: async ({ id, ...updates }: UpdateRecurringData) => {
      const { data, error } = await supabase
        .from('recurring_transactions')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-transactions', householdId] });
    },
  });

  const deleteRecurring = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('recurring_transactions')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-transactions', householdId] });
    },
  });

  // Generate forecast for the next N months
  const generateForecast = (months: number = 12, initialBalance: number = 0): MonthlyForecast[] => {
    const transactions = recurringQuery.data ?? [];
    const futureTransactions = futureTransactionsQuery.data ?? [];
    const activeTransactions = transactions.filter(t => t.is_active);
    
    const forecast: MonthlyForecast[] = [];
    let accumulated = initialBalance;
    
    for (let i = 0; i < months; i++) {
      const targetDate = addMonths(new Date(), i);
      const monthStart = startOfMonth(targetDate);
      const monthEnd = endOfMonth(targetDate);
      const monthKey = format(targetDate, 'yyyy-MM');
      const monthLabel = format(targetDate, 'MMM/yy');
      
      let income = 0;
      let expenses = 0;
      
      // Add recurring transactions
      activeTransactions.forEach(t => {
        const startDate = new Date(t.start_date);
        const endDate = t.end_date ? new Date(t.end_date) : null;
        
        // Check if transaction is active in this month
        if (startDate > monthEnd) return; // Hasn't started yet
        if (endDate && endDate < monthStart) return; // Already ended
        
        let occurrences = 0;
        
        switch (t.frequency) {
          case 'monthly':
            occurrences = 1;
            break;
          case 'weekly':
            occurrences = 4; // Approximate
            break;
          case 'yearly':
            // Only count if this is the month of the start date
            if (targetDate.getMonth() === startDate.getMonth()) {
              occurrences = 1;
            }
            break;
        }
        
        const amount = t.amount * occurrences;
        
        if (t.type === 'income') {
          income += amount;
        } else {
          expenses += amount;
        }
      });

      // Add single future transactions for this month
      futureTransactions.forEach(t => {
        const transactionDate = new Date(t.date);
        if (transactionDate >= monthStart && transactionDate <= monthEnd) {
          const amount = Number(t.amount);
          if (t.category?.type === 'income') {
            income += amount;
          } else {
            expenses += amount;
          }
        }
      });
      
      const balance = income - expenses;
      accumulated += balance;
      
      forecast.push({
        month: monthKey,
        monthLabel,
        income,
        expenses,
        balance,
        accumulated,
      });
    }
    
    return forecast;
  };

  return {
    recurring: recurringQuery.data ?? [],
    futureTransactions: futureTransactionsQuery.data ?? [],
    isLoading: recurringQuery.isLoading || futureTransactionsQuery.isLoading,
    error: recurringQuery.error || futureTransactionsQuery.error,
    createRecurring,
    updateRecurring,
    deleteRecurring,
    generateForecast,
  };
}
