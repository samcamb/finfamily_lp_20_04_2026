import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export function useUserRoles() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch roles for all members in household
  const { data: memberRoles = [], isLoading } = useQuery({
    queryKey: ['member-roles', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return [];
      
      // First get all profile ids in household
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id')
        .eq('household_id', profile.household_id);
      
      if (profilesError) throw profilesError;
      
      const profileIds = profiles.map(p => p.id);
      
      // Then get roles for those profiles
      const { data, error } = await supabase
        .from('user_roles')
        .select('*')
        .in('user_id', profileIds);
      
      if (error) throw error;
      return data as UserRole[];
    },
    enabled: !!profile?.household_id
  });

  // Update user role using upsert
  const updateRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      // Use upsert to handle both insert and update in one operation
      const { error } = await supabase
        .from('user_roles')
        .upsert(
          { user_id: userId, role },
          { onConflict: 'user_id,role', ignoreDuplicates: false }
        );
      
      // If we get a conflict, we need to delete old role and insert new
      if (error?.code === '23505') {
        // Delete existing roles for this user first
        await supabase
          .from('user_roles')
          .delete()
          .eq('user_id', userId);
        
        // Then insert the new role
        const { error: insertError } = await supabase
          .from('user_roles')
          .insert({ user_id: userId, role });
        
        if (insertError) throw insertError;
      } else if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['member-roles'] });
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['user-roles'] });
    }
  });

  // Get role for a specific user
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
