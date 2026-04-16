import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface Household {
  id: string;
  name: string;
  plan_tier: 'free' | 'essential' | 'direct' | 'private' | 'pro' | 'master';
  monthly_salary: number;
  created_at: string;
  updated_at: string;
}

const DEFAULT_CATEGORIES = [
  { name: 'Fixas', icon: 'home', type: 'expense' as const, percentage: 40 },
  { name: 'Investimentos', icon: 'trending-up', type: 'expense' as const, percentage: 20 },
  { name: 'Wish List', icon: 'gift', type: 'expense' as const, percentage: 10 },
  { name: 'Transporte', icon: 'car', type: 'expense' as const, percentage: 20 },
  { name: 'Emergências', icon: 'shield', type: 'expense' as const, percentage: 10 },
  { name: 'Lazer', icon: 'gamepad-2', type: 'expense' as const, percentage: 40 },
  { name: 'Alimentação', icon: 'utensils', type: 'expense' as const, percentage: 30 },
  { name: 'Salário', icon: 'briefcase', type: 'income' as const, percentage: 0 },
  { name: 'Freelance', icon: 'laptop', type: 'income' as const, percentage: 0 },
  { name: 'Rendimentos', icon: 'bar-chart', type: 'income' as const, percentage: 0 },
  { name: 'Presente', icon: 'gift', type: 'income' as const, percentage: 0 },
  { name: 'Outros', icon: 'plus-circle', type: 'income' as const, percentage: 0 },
];

export function useHousehold() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const { data: household, isLoading, error } = useQuery({
    queryKey: ['household', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return null;
      
      const { data, error } = await supabase
        .from('households')
        .select('*')
        .eq('id', profile.household_id)
        .maybeSingle();
      
      if (error) throw error;
      return data as Household | null;
    },
    enabled: !!profile?.household_id
  });

  const createHousehold = useMutation({
    mutationFn: async (name: string) => {
      const { data: newHousehold, error: householdError } = await supabase
        .from('households')
        .insert({ name, created_by: profile?.id })
        .select()
        .single();
      
      if (householdError) throw householdError;

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ household_id: newHousehold.id })
        .eq('id', profile?.id);
      
      if (profileError) throw profileError;

      // Use upsert to avoid duplicate role errors
      await supabase
        .from('user_roles')
        .upsert(
          { user_id: profile?.id!, role: 'parent' as const },
          { onConflict: 'user_id' }
        );

      // Small delay to ensure profile update is visible to RLS
      await new Promise(resolve => setTimeout(resolve, 300));

      // Create default categories
      const categories = DEFAULT_CATEGORIES.map(cat => ({
        name: cat.name,
        icon: cat.icon,
        type: cat.type,
        household_id: newHousehold.id,
      }));

      const { data: createdCategories, error: catError } = await supabase
        .from('categories')
        .insert(categories)
        .select();

      if (catError) throw catError;

      // Create category budgets for expense categories
      if (createdCategories) {
        const budgets = createdCategories
          .filter(cat => {
            const def = DEFAULT_CATEGORIES.find(d => d.name === cat.name);
            return def && def.type === 'expense' && def.percentage > 0;
          })
          .map(cat => {
            const def = DEFAULT_CATEGORIES.find(d => d.name === cat.name)!;
            return {
              category_id: cat.id,
              household_id: newHousehold.id,
              budget_percentage: def.percentage,
              monthly_limit: 0,
            };
          });

        if (budgets.length > 0) {
          await supabase.from('category_budgets').insert(budgets);
        }
      }

      return newHousehold as Household;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    }
  });

  const updateSalary = useMutation({
    mutationFn: async (monthly_salary: number) => {
      if (!profile?.household_id) throw new Error('No household');
      const { error } = await supabase
        .from('households')
        .update({ monthly_salary } as any)
        .eq('id', profile.household_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] });
    }
  });

  return {
    household,
    isLoading,
    error,
    createHousehold,
    updateSalary
  };
}
