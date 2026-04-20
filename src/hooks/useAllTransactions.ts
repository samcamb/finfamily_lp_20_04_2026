import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';
import { startOfMonth, subMonths, format } from 'date-fns';
import { Transaction } from './useTransactions';

export function useAllTransactions() {
  const { effectiveHouseholdId } = useEffectiveHousehold();
  
  // Get transactions from last 6 months for charts
  const sixMonthsAgo = format(startOfMonth(subMonths(new Date(), 5)), 'yyyy-MM-dd');

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['all-transactions', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data, error } = await supabase
        .from('transactions')
        .select(`
          *,
          category:categories(id, name, icon, type),
          profile:profiles!transactions_created_by_profile_id_fkey(id, first_name, avatar_url)
        `)
        .eq('household_id', effectiveHouseholdId)
        .gte('date', sixMonthsAgo)
        .order('date', { ascending: false });

      if (error) throw error;
      return data as Transaction[];
    },
    enabled: !!effectiveHouseholdId
  });

  return { transactions, isLoading };
}
