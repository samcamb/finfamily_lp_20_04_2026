import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';

export interface Category {
  id: string;
  name: string;
  icon: string;
  type: 'income' | 'expense';
  household_id: string;
  parent_category_id: string | null;
  budget_group: string | null;
  created_at: string;
}

export function useCategories() {
  const { effectiveHouseholdId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading, error } = useQuery({
    queryKey: ['categories', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('household_id', effectiveHouseholdId)
        .order('name');
      
      if (error) throw error;
      return data as Category[];
    },
    enabled: !!effectiveHouseholdId
  });

  const createCategory = useMutation({
    mutationFn: async (category: { name: string; icon: string; type: 'income' | 'expense'; parent_category_id?: string | null; budget_group?: string | null }) => {
      if (!effectiveHouseholdId) {
        throw new Error('User not associated with a household');
      }

      const { data, error } = await supabase
        .from('categories')
        .insert({
          ...category,
          household_id: effectiveHouseholdId,
          acted_by_admin_id: actedByAdminId,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    }
  });

  const updateCategory = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Category> & { id: string }) => {
      const patch: any = { ...updates };
      if (actedByAdminId) patch.acted_by_admin_id = actedByAdminId;
      const { data, error } = await supabase
        .from('categories')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    }
  });

  const deleteCategory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('categories')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    }
  });

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');

  const getSubcategories = (budgetGroup: string) => {
    return expenseCategories.filter(c => c.budget_group === budgetGroup);
  };

  return {
    categories,
    incomeCategories,
    expenseCategories,
    isLoading,
    error,
    createCategory,
    updateCategory,
    deleteCategory,
    getSubcategories
  };
}
