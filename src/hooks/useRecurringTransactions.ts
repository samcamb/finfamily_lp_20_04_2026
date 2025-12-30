import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { addMonths, addWeeks, addYears, format, startOfMonth, endOfMonth, endOfYear } from 'date-fns';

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
  year?: number;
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
  created_by?: string | null;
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
  created_by?: string | null;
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

  // Generate transactions for a recurring transaction until end of year (or next year if Nov/Dec)
  const generateTransactionsForRecurring = async (
    recurringId: string,
    data: CreateRecurringData
  ) => {
    if (!householdId) return 0;
    
    const startDate = data.start_date ? new Date(data.start_date) : new Date();
    const dayOfMonth = data.day_of_month || startDate.getDate();
    const currentYear = startDate.getFullYear();
    
    // Se criar em Nov/Dez, gera até dezembro do próximo ano
    const generateUntilYear = startDate.getMonth() >= 10 ? currentYear + 1 : currentYear;
    const endDate = new Date(generateUntilYear, 11, 31); // 31 de dezembro
    
    const transactions: any[] = [];
    let currentDate = new Date(startDate.getFullYear(), startDate.getMonth(), dayOfMonth);
    
    // Se o dia já passou neste mês, começa do próximo
    if (currentDate < startDate) {
      currentDate = addMonths(currentDate, 1);
    }
    
    while (currentDate <= endDate) {
      transactions.push({
        amount: data.amount,
        description: data.name,
        date: format(currentDate, 'yyyy-MM-dd'),
        category_id: data.category_id,
        household_id: householdId,
        created_by_profile_id: data.created_by || profile?.id,
        payment_method_id: data.payment_method_id,
        payment_method_type: data.payment_method_type,
        is_paid: false,
        recurring_transaction_id: recurringId,
      });
      
      if (data.frequency === 'monthly') {
        currentDate = addMonths(currentDate, 1);
        // Handle months with fewer days
        if (currentDate.getDate() !== dayOfMonth) {
          currentDate.setDate(0); // Last day of previous month
        }
      } else if (data.frequency === 'weekly') {
        currentDate = addWeeks(currentDate, 1);
      } else if (data.frequency === 'yearly') {
        currentDate = addYears(currentDate, 1);
      }
    }
    
    if (transactions.length > 0) {
      const { error } = await supabase.from('transactions').insert(transactions);
      if (error) throw error;
    }
    
    return transactions.length;
  };

  const createRecurring = useMutation({
    mutationFn: async ({ 
      data, 
      generateTransactions = true 
    }: { 
      data: CreateRecurringData & { created_by?: string }; 
      generateTransactions?: boolean 
    }) => {
      if (!householdId) throw new Error('No household');
      
      const currentYear = new Date().getFullYear();
      
      const { data: result, error } = await supabase
        .from('recurring_transactions')
        .insert({
          ...data,
          household_id: householdId,
          created_by: data.created_by || profile?.id,
          year: currentYear,
        })
        .select()
        .single();

      if (error) throw error;
      
      // Generate transactions if requested (for all frequencies)
      let transactionsCreated = 0;
      if (generateTransactions) {
        transactionsCreated = await generateTransactionsForRecurring(result.id, data) || 0;
      }
      
      return { ...result, transactionsCreated };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-transactions', householdId] });
      queryClient.invalidateQueries({ queryKey: ['future-transactions', householdId] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });

  const updateRecurring = useMutation({
    mutationFn: async ({ 
      id, 
      updateFutureTransactions = false,
      ...updates 
    }: UpdateRecurringData & { updateFutureTransactions?: boolean }) => {
      const { data, error } = await supabase
        .from('recurring_transactions')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      
      // Update future unpaid transactions if requested
      if (updateFutureTransactions) {
        const today = format(new Date(), 'yyyy-MM-dd');
        const updateData: any = {};
        
        if (updates.amount !== undefined) updateData.amount = updates.amount;
        if (updates.name !== undefined) updateData.description = updates.name;
        if (updates.category_id !== undefined) updateData.category_id = updates.category_id;
        if (updates.payment_method_id !== undefined) updateData.payment_method_id = updates.payment_method_id;
        if (updates.payment_method_type !== undefined) updateData.payment_method_type = updates.payment_method_type;
        
        if (Object.keys(updateData).length > 0) {
          await supabase
            .from('transactions')
            .update(updateData)
            .eq('recurring_transaction_id', id)
            .eq('is_paid', false)
            .gte('date', today);
        }
      }
      
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-transactions', householdId] });
      queryClient.invalidateQueries({ queryKey: ['future-transactions', householdId] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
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
      queryClient.invalidateQueries({ queryKey: ['future-transactions', householdId] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });

  // Copy recurring transactions to next year
  const copyToNextYear = useMutation({
    mutationFn: async ({
      transactionIds,
      targetYear,
      adjustmentPercent = 0,
    }: {
      transactionIds: string[];
      targetYear: number;
      adjustmentPercent?: number;
    }) => {
      if (!householdId) throw new Error('No household');
      
      const transactions = recurringQuery.data ?? [];
      const toCopy = transactions.filter(t => transactionIds.includes(t.id));
      
      if (toCopy.length === 0) throw new Error('No transactions to copy');

      const multiplier = 1 + adjustmentPercent / 100;
      
      const newTransactions = toCopy.map(t => ({
        name: t.name,
        amount: Math.round(t.amount * multiplier * 100) / 100, // Round to 2 decimals
        type: t.type,
        frequency: t.frequency,
        day_of_month: t.day_of_month,
        category_id: t.category_id,
        payment_method_type: t.payment_method_type,
        payment_method_id: t.payment_method_id,
        start_date: format(new Date(targetYear, 0, 1), 'yyyy-MM-dd'),
        end_date: null,
        is_active: true,
        household_id: householdId,
        created_by: t.created_by,
        year: targetYear,
      }));

      const { data, error } = await supabase
        .from('recurring_transactions')
        .insert(newTransactions)
        .select();

      if (error) throw error;

      // Generate transactions for each new recurring
      let totalTransactionsCreated = 0;
      for (const newRec of data) {
        const original = toCopy.find(t => t.name === newRec.name);
        if (original) {
          const count = await generateTransactionsForRecurring(newRec.id, {
            name: newRec.name,
            amount: newRec.amount,
            type: newRec.type as 'income' | 'expense',
            frequency: newRec.frequency as 'monthly' | 'weekly' | 'yearly',
            day_of_month: newRec.day_of_month,
            category_id: newRec.category_id,
            payment_method_type: newRec.payment_method_type as any,
            payment_method_id: newRec.payment_method_id,
            start_date: newRec.start_date,
            created_by: newRec.created_by,
          });
          totalTransactionsCreated += count || 0;
        }
      }

      return { 
        copiedCount: data.length, 
        transactionsCreated: totalTransactionsCreated 
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring-transactions', householdId] });
      queryClient.invalidateQueries({ queryKey: ['future-transactions', householdId] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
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
    copyToNextYear,
    generateForecast,
  };
}
