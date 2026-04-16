import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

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
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading, error } = useQuery({
    queryKey: ['categories', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return [];
      
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('household_id', profile.household_id)
        .order('name');
      
      if (error) throw error;
      return data as Category[];
    },
    enabled: !!profile?.household_id
  });

  const createCategory = useMutation({
    mutationFn: async (category: { name: string; icon: string; type: 'income' | 'expense'; parent_category_id?: string | null; budget_group?: string | null }) => {
      if (!profile?.household_id) {
        throw new Error('User not associated with a household');
      }

      const { data, error } = await supabase
        .from('categories')
        .insert({
          ...category,
          household_id: profile.household_id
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
      const { data, error } = await supabase
        .from('categories')
        .update(updates)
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
