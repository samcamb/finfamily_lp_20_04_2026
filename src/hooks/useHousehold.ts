import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface Household {
  id: string;
  name: string;
  plan_tier: 'free' | 'pro';
  monthly_salary: number;
  created_at: string;
  updated_at: string;
}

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

      const { error: roleError } = await supabase
        .from('user_roles')
        .insert({ user_id: profile?.id, role: 'admin' });
      
      if (roleError) throw roleError;

      const defaultCategories = [
        { name: 'Alimentação', icon: 'utensils', type: 'expense' as const, household_id: newHousehold.id },
        { name: 'Transporte', icon: 'car', type: 'expense' as const, household_id: newHousehold.id },
        { name: 'Moradia', icon: 'home', type: 'expense' as const, household_id: newHousehold.id },
        { name: 'Saúde', icon: 'heart', type: 'expense' as const, household_id: newHousehold.id },
        { name: 'Educação', icon: 'book', type: 'expense' as const, household_id: newHousehold.id },
        { name: 'Lazer', icon: 'gamepad-2', type: 'expense' as const, household_id: newHousehold.id },
        { name: 'Salário', icon: 'briefcase', type: 'income' as const, household_id: newHousehold.id },
        { name: 'Freelance', icon: 'laptop', type: 'income' as const, household_id: newHousehold.id },
        { name: 'Investimentos', icon: 'trending-up', type: 'income' as const, household_id: newHousehold.id },
      ];

      await supabase.from('categories').insert(defaultCategories);

      return newHousehold as Household;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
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
