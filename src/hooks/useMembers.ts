import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

export interface Member {
  id: string;
  first_name: string | null;
  avatar_url: string | null;
  telegram_chat_id: string | null;
  role?: AppRole;
}

export function useMembers() {
  const { profile } = useAuth();

  const { data: members = [], isLoading, error } = useQuery({
    queryKey: ['members', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return [];
      
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id,
          first_name,
          avatar_url,
          telegram_chat_id
        `)
        .eq('household_id', profile.household_id);
      
      if (error) throw error;
      
      // Fetch roles for each member
      const memberIds = data.map(m => m.id);
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .in('user_id', memberIds);
      
      const rolesMap = new Map(roles?.map(r => [r.user_id, r.role as AppRole]) || []);
      
      return data.map(m => ({
        ...m,
        role: rolesMap.get(m.id) || 'member'
      })) as Member[];
    },
    enabled: !!profile?.household_id
  });

  return {
    members,
    isLoading,
    error
  };
}
