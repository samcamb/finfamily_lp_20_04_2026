import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';

export function usePendingTransactions() {
  const { effectiveHouseholdId } = useEffectiveHousehold();

  const { data: pendingTransactions = [], isLoading } = useQuery({
    queryKey: ['pending-transactions', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];

      const { data, error } = await supabase
        .from('transactions')
        .select(`
          id,
          amount,
          description,
          date,
          is_paid,
          payment_method_type,
          created_by_profile_id,
          category:categories(id, name, type, icon)
        `)
        .eq('household_id', effectiveHouseholdId)
        .eq('is_paid', false)
        .eq('is_transfer', false)
        .order('date', { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!effectiveHouseholdId,
  });

  const totalPending = pendingTransactions.reduce((sum, t) => {
    const isExpense = t.category?.type === 'expense';
    return sum + (isExpense ? Number(t.amount) : 0);
  }, 0);

  return {
    pendingTransactions,
    totalPending,
    pendingCount: pendingTransactions.length,
    isLoading,
  };
}
