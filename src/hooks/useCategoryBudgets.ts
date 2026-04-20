import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';

export interface CategoryBudget {
  id: string;
  category_id: string;
  household_id: string;
  monthly_limit: number;
  budget_percentage: number;
  created_at: string;
  updated_at: string;
}

export function useCategoryBudgets() {
  const { effectiveHouseholdId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const { data: budgets = [], isLoading } = useQuery({
    queryKey: ['category_budgets', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      const { data, error } = await supabase
        .from('category_budgets')
        .select('*')
        .eq('household_id', effectiveHouseholdId);
      if (error) throw error;
      return data as CategoryBudget[];
    },
    enabled: !!effectiveHouseholdId,
  });

  const upsertBudget = useMutation({
    mutationFn: async ({ category_id, monthly_limit, budget_percentage }: { category_id: string; monthly_limit: number; budget_percentage?: number }) => {
      if (!effectiveHouseholdId) throw new Error('No household');
      const existing = budgets.find(b => b.category_id === category_id);
      if (monthly_limit <= 0 && (!budget_percentage || budget_percentage <= 0)) {
        if (existing) {
          const { error } = await supabase.from('category_budgets').delete().eq('id', existing.id);
          if (error) throw error;
        }
        return null;
      }
      const payload: any = { monthly_limit };
      if (budget_percentage !== undefined) payload.budget_percentage = budget_percentage;
      if (actedByAdminId) payload.acted_by_admin_id = actedByAdminId;
      
      if (existing) {
        const { error } = await supabase
          .from('category_budgets')
          .update(payload)
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('category_budgets')
          .insert({ category_id, household_id: effectiveHouseholdId, ...payload });
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['category_budgets'] }),
  });

  const getBudgetForCategory = (categoryId: string) => {
    return budgets.find(b => b.category_id === categoryId);
  };

  return { budgets, isLoading, upsertBudget, getBudgetForCategory };
}
