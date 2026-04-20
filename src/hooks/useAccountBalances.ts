import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export function useAccountBalances() {
  const { profile } = useAuth();

  const { data: balanceMap = {}, isLoading } = useQuery({
    queryKey: ['account-balances', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return {};

      const map: Record<string, number> = {};
      let from = 0;
      const pageSize = 1000;

      while (true) {
        const { data, error } = await supabase
          .from('transactions')
          .select('amount, payment_method_id, payment_method_type, is_paid, category:categories(type)')
          .eq('household_id', profile.household_id)
          .eq('is_paid', true)
          .eq('is_transfer', false)
          .not('payment_method_id', 'is', null)
          .range(from, from + pageSize - 1);

        if (error) throw error;
        if (!data || data.length === 0) break;

        for (const t of data) {
          const pmId = t.payment_method_id;
          if (!pmId) continue;
          // Bank/wallet only — credit card cash-flow is handled by invoice payments,
          // not by individual purchases.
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

        if (data.length < pageSize) break;
        from += pageSize;
      }

      return map;
    },
    enabled: !!profile?.household_id,
  });

  return { balanceMap, isLoading };
}
