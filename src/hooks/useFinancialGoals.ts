import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';
import { differenceInMonths } from 'date-fns';

export interface FinancialGoal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  color: string;
  icon: string;
  status: 'active' | 'completed' | 'paused';
  household_id: string;
  created_by: string | null;
  acted_by_admin_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateGoalData {
  name: string;
  target_amount: number;
  current_amount?: number;
  deadline?: string | null;
  color?: string;
  icon?: string;
}

export interface UpdateGoalData {
  id: string;
  name?: string;
  target_amount?: number;
  current_amount?: number;
  deadline?: string | null;
  color?: string;
  icon?: string;
  status?: 'active' | 'completed' | 'paused';
}

export function calculateProgress(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min((current / target) * 100, 100);
}

export function calculateMonthsRemaining(deadline: string | null): number {
  if (!deadline) return 0;
  const months = differenceInMonths(new Date(deadline), new Date());
  return Math.max(months, 0);
}

export function calculateMonthlyEffort(current: number, target: number, deadline: string | null): number {
  const remaining = target - current;
  if (remaining <= 0) return 0;
  
  const months = calculateMonthsRemaining(deadline);
  if (months <= 0) return remaining;
  
  return remaining / months;
}

export function useFinancialGoals() {
  const { profile } = useAuth();
  const { effectiveHouseholdId, effectiveProfileId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const goalsQuery = useQuery({
    queryKey: ['financial-goals', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data, error } = await supabase
        .from('financial_goals')
        .select('*')
        .eq('household_id', effectiveHouseholdId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as FinancialGoal[];
    },
    enabled: !!effectiveHouseholdId,
  });

  const createGoal = useMutation({
    mutationFn: async (goalData: CreateGoalData & { created_by?: string }) => {
      if (!effectiveHouseholdId) throw new Error('No household');
      
      const { data, error } = await supabase
        .from('financial_goals')
        .insert({
          ...goalData,
          household_id: effectiveHouseholdId,
          created_by: goalData.created_by || effectiveProfileId || profile?.id,
          acted_by_admin_id: actedByAdminId,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial-goals'] });
    },
  });

  const updateGoal = useMutation({
    mutationFn: async ({ id, ...updates }: UpdateGoalData) => {
      const patch: any = { ...updates };
      if (actedByAdminId) patch.acted_by_admin_id = actedByAdminId;
      const { data, error } = await supabase
        .from('financial_goals')
        .update(patch)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial-goals'] });
    },
  });

  const addFunds = useMutation({
    mutationFn: async ({ goalId, amount }: { goalId: string; amount: number }) => {
      const { data: goal, error: fetchError } = await supabase
        .from('financial_goals')
        .select('current_amount, target_amount')
        .eq('id', goalId)
        .single();

      if (fetchError) throw fetchError;

      const newAmount = (goal.current_amount || 0) + amount;
      const newStatus = newAmount >= goal.target_amount ? 'completed' : 'active';

      const patch: any = { 
        current_amount: newAmount,
        status: newStatus,
      };
      if (actedByAdminId) patch.acted_by_admin_id = actedByAdminId;

      const { data, error } = await supabase
        .from('financial_goals')
        .update(patch)
        .eq('id', goalId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial-goals'] });
    },
  });

  const deleteGoal = useMutation({
    mutationFn: async (goalId: string) => {
      const { error } = await supabase
        .from('financial_goals')
        .delete()
        .eq('id', goalId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial-goals'] });
    },
  });

  return {
    goals: goalsQuery.data ?? [],
    isLoading: goalsQuery.isLoading,
    error: goalsQuery.error,
    createGoal,
    updateGoal,
    addFunds,
    deleteGoal,
  };
}
