import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';

export interface Invite {
  id: string;
  email: string;
  code: string;
  household_id: string;
  invited_by: string;
  status: 'pending' | 'accepted' | 'expired';
  expires_at: string;
  created_at: string;
}

export function useInvites() {
  const { profile } = useAuth();
  const { effectiveHouseholdId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const { data: invites = [], isLoading } = useQuery({
    queryKey: ['invites', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data, error } = await supabase
        .from('invites')
        .select('*')
        .eq('household_id', effectiveHouseholdId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Invite[];
    },
    enabled: !!effectiveHouseholdId
  });

  const createInvite = useMutation({
    mutationFn: async (email: string) => {
      if (!effectiveHouseholdId) throw new Error('Household não encontrado');
      
      const code = Math.random().toString(36).substring(2, 10).toUpperCase();
      
      const { data, error } = await supabase
        .from('invites')
        .insert({
          email: email.toLowerCase().trim(),
          code,
          household_id: effectiveHouseholdId,
          invited_by: profile?.id || '',
          acted_by_admin_id: actedByAdminId,
        } as any)
        .select()
        .single();
      
      if (error) throw error;
      return data as Invite;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invites'] });
    }
  });

  const deleteInvite = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('invites')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invites'] });
    }
  });

  return {
    invites,
    isLoading,
    createInvite,
    deleteInvite,
    pendingInvites: invites.filter(i => i.status === 'pending')
  };
}

// Hook separado para verificar código de convite (usado no signup)
export function useInviteCode() {
  const verifyCode = async (code: string): Promise<Invite | null> => {
    const { data, error } = await supabase
      .from('invites')
      .select('*')
      .eq('code', code.toUpperCase())
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    
    if (error) throw error;
    return data as Invite | null;
  };

  const waitForProfile = async (userId: string, maxAttempts = 10): Promise<boolean> => {
    for (let i = 0; i < maxAttempts; i++) {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle();
      
      if (data) return true;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    return false;
  };

  const acceptInvite = async (inviteId: string, userId: string, userEmail: string) => {
    const profileExists = await waitForProfile(userId);
    if (!profileExists) {
      throw new Error('Perfil não foi criado. Tente novamente.');
    }

    const { data: invite, error: fetchError } = await supabase
      .from('invites')
      .select('household_id')
      .eq('id', inviteId)
      .single();
    
    if (fetchError || !invite) throw new Error('Convite não encontrado');

    const { error: profileError } = await supabase
      .from('profiles')
      .update({ household_id: invite.household_id })
      .eq('id', userId);
    
    if (profileError) throw profileError;

    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({ user_id: userId, role: 'member' });
    
    if (roleError) throw roleError;

    const { error: updateError } = await supabase
      .from('invites')
      .update({ status: 'accepted' })
      .eq('id', inviteId);
    
    if (updateError) {
      console.warn('Não foi possível marcar convite como aceito:', updateError.message);
    }
  };

  return { verifyCode, acceptInvite };
}
