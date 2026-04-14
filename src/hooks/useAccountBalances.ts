import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export function useAccountBalances() {
  const { profile } = useAuth();

  const { data: balanceMap = {}, isLoading } = useQuery({
    queryKey: ['account-balances', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return {};

      // Fetch ALL paid, non-transfer transactions for the household
      const { data, error } = await supabase
        .from('transactions')
        .select('amount, payment_method_id, payment_method_type, category:categories(type)')
        .eq('household_id', profile.household_id)
        .eq('is_paid', true)
        .eq('is_transfer', false)
        .not('payment_method_id', 'is', null);

      if (error) throw error;

      const map: Record<string, number> = {};

      for (const t of data || []) {
        const pmId = t.payment_method_id;
        if (!pmId) continue;
        // Only count bank_account and wallet (credit cards have their own invoice logic)
        if (t.payment_method_type !== 'bank_account' && t.payment_method_type !== 'wallet') continue;

        if (!map[pmId]) map[pmId] = 0;

        const amount = Number(t.amount);
        const catType = (t.category as any)?.type;

        if (catType === 'income') {
          map[pmId] += amount;
        } else {
          map[pmId] -= amount;
        }
      }

      return map;
    },
    enabled: !!profile?.household_id,
  });

  return { balanceMap, isLoading };
}
