import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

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
  const queryClient = useQueryClient();

  const { data: invites = [], isLoading } = useQuery({
    queryKey: ['invites', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return [];
      
      const { data, error } = await supabase
        .from('invites')
        .select('*')
        .eq('household_id', profile.household_id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Invite[];
    },
    enabled: !!profile?.household_id
  });

  const createInvite = useMutation({
    mutationFn: async (email: string) => {
      if (!profile?.household_id) throw new Error('Household não encontrado');
      
      // Generate a unique 8-character code
      const code = Math.random().toString(36).substring(2, 10).toUpperCase();
      
      const { data, error } = await supabase
        .from('invites')
        .insert({
          email: email.toLowerCase().trim(),
          code,
          household_id: profile.household_id,
          invited_by: profile.id,
        })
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

  const acceptInvite = async (inviteId: string, userId: string) => {
    // 1. Buscar o convite para pegar o household_id
    const { data: invite, error: fetchError } = await supabase
      .from('invites')
      .select('household_id')
      .eq('id', inviteId)
      .single();
    
    if (fetchError || !invite) throw new Error('Convite não encontrado');

    // 2. Atualizar o perfil do usuário com o household_id
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ household_id: invite.household_id })
      .eq('id', userId);
    
    if (profileError) throw profileError;

    // 3. Adicionar role de membro
    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({ user_id: userId, role: 'member' });
    
    if (roleError) throw roleError;

    // 4. Marcar convite como aceito
    const { error: updateError } = await supabase
      .from('invites')
      .update({ status: 'accepted' })
      .eq('id', inviteId);
    
    if (updateError) throw updateError;
  };

  return { verifyCode, acceptInvite };
}
