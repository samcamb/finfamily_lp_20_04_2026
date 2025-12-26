import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export function usePendingTransactions() {
  const { profile } = useAuth();

  const { data: pendingTransactions = [], isLoading } = useQuery({
    queryKey: ['pending-transactions', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return [];

      const { data, error } = await supabase
        .from('transactions')
        .select(`
          id,
          amount,
          description,
          date,
          is_paid,
          category:categories(id, name, type, icon)
        `)
        .eq('household_id', profile.household_id)
        .eq('is_paid', false)
        .eq('is_transfer', false)
        .order('date', { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.household_id,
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
