import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';
import { useCategories } from './useCategories';

interface CreateTransferData {
  amount: number;
  description?: string;
  date: string;
  from_account_id: string;
  from_account_type: 'bank_account' | 'credit_card' | 'wallet';
  to_account_id: string;
  to_account_type: 'bank_account' | 'credit_card' | 'wallet';
}

export function useTransfers() {
  const { effectiveHouseholdId, effectiveProfileId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();
  const { categories } = useCategories();

  const createTransfer = useMutation({
    mutationFn: async (transfer: CreateTransferData) => {
      if (!effectiveHouseholdId) {
        throw new Error('User not associated with a household');
      }

      // Find or create transfer categories
      let expenseCategory = categories.find(c => c.name.toLowerCase() === 'transferência' && c.type === 'expense');
      let incomeCategory = categories.find(c => c.name.toLowerCase() === 'transferência' && c.type === 'income');

      if (!expenseCategory) {
        const { data } = await supabase
          .from('categories')
          .insert({ name: 'Transferência', type: 'expense', icon: 'arrow-right-left', household_id: effectiveHouseholdId, acted_by_admin_id: actedByAdminId })
          .select()
          .single();
        expenseCategory = data;
      }

      if (!incomeCategory) {
        const { data } = await supabase
          .from('categories')
          .insert({ name: 'Transferência', type: 'income', icon: 'arrow-right-left', household_id: effectiveHouseholdId, acted_by_admin_id: actedByAdminId })
          .select()
          .single();
        incomeCategory = data;
      }

      const linkedTransferId = crypto.randomUUID();

      const outgoingData = {
        amount: transfer.amount,
        description: transfer.description || 'Transferência',
        date: transfer.date,
        category_id: expenseCategory?.id,
        household_id: effectiveHouseholdId,
        created_by_profile_id: effectiveProfileId,
        acted_by_admin_id: actedByAdminId,
        payment_method_id: transfer.from_account_id,
        payment_method_type: transfer.from_account_type,
        is_transfer: true,
        linked_transfer_id: linkedTransferId,
        is_paid: true,
      };

      const incomingData = {
        amount: transfer.amount,
        description: transfer.description || 'Transferência',
        date: transfer.date,
        category_id: incomeCategory?.id,
        household_id: effectiveHouseholdId,
        created_by_profile_id: effectiveProfileId,
        acted_by_admin_id: actedByAdminId,
        payment_method_id: transfer.to_account_id,
        payment_method_type: transfer.to_account_type,
        is_transfer: true,
        linked_transfer_id: linkedTransferId,
        is_paid: true,
      };

      const { data, error } = await supabase
        .from('transactions')
        .insert([outgoingData, incomingData])
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
    },
  });

  return { createTransfer };
}
