import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';
import { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export function useUserRoles() {
  const { user } = useAuth();
  const { effectiveHouseholdId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const { data: memberRoles = [], isLoading } = useQuery({
    queryKey: ['member-roles', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id')
        .eq('household_id', effectiveHouseholdId);
      
      if (profilesError) throw profilesError;
      
      const profileIds = profiles.map(p => p.id);
      
      const { data, error } = await supabase
        .from('user_roles')
        .select('*')
        .in('user_id', profileIds);
      
      if (error) throw error;
      return data as UserRole[];
    },
    enabled: !!effectiveHouseholdId
  });

  const updateRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userId);
      
      const { error } = await supabase
        .from('user_roles')
        .insert({ user_id: userId, role });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['member-roles'] });
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['user-roles'] });
    }
  });

  const getRoleForUser = (userId: string): AppRole | null => {
    const role = memberRoles.find(r => r.user_id === userId);
    return role?.role || null;
  };

  return {
    memberRoles,
    isLoading,
    updateRole,
    getRoleForUser
  };
}
