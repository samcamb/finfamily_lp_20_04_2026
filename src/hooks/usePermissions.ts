import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Database } from '@/integrations/supabase/types';

type PaymentMethodType = Database['public']['Enums']['payment_method_type'];
type AppRole = Database['public']['Enums']['app_role'];

export interface Permission {
  id: string;
  household_id: string;
  user_id: string;
  payment_method_type: PaymentMethodType;
  payment_method_id: string;
  can_view: boolean;
  can_transact: boolean;
  granted_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePermissionData {
  user_id: string;
  payment_method_type: PaymentMethodType;
  payment_method_id: string;
  can_view?: boolean;
  can_transact?: boolean;
}

export interface UpdatePermissionData {
  id: string;
  can_view?: boolean;
  can_transact?: boolean;
}

export function usePermissions() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch user's roles
  const { data: userRoles = [] } = useQuery({
    queryKey: ['user-roles', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);
      
      if (error) throw error;
      return data.map(r => r.role as AppRole);
    },
    enabled: !!user?.id
  });

  // Check role helpers
  const isAdmin = userRoles.includes('admin');
  const isParent = userRoles.includes('parent') || isAdmin;
  const isChild = userRoles.includes('child');
  const isParentOrAdmin = isAdmin || isParent;

  // Fetch all permissions for the household (for admins/parents)
  const { data: householdPermissions = [], isLoading: isLoadingPermissions } = useQuery({
    queryKey: ['household-permissions', profile?.household_id],
    queryFn: async () => {
      if (!profile?.household_id) return [];
      
      const { data, error } = await supabase
        .from('payment_method_permissions')
        .select('*')
        .eq('household_id', profile.household_id);
      
      if (error) throw error;
      return data as Permission[];
    },
    enabled: !!profile?.household_id && isParentOrAdmin
  });

  // Fetch own permissions (for children)
  const { data: myPermissions = [] } = useQuery({
    queryKey: ['my-permissions', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from('payment_method_permissions')
        .select('*')
        .eq('user_id', user.id);
      
      if (error) throw error;
      return data as Permission[];
    },
    enabled: !!user?.id && isChild
  });

  const permissions = isParentOrAdmin ? householdPermissions : myPermissions;

  // Create permission
  const createPermission = useMutation({
    mutationFn: async (data: CreatePermissionData) => {
      if (!profile?.household_id || !user?.id) throw new Error('Not authenticated');
      
      const { error } = await supabase
        .from('payment_method_permissions')
        .insert({
          household_id: profile.household_id,
          user_id: data.user_id,
          payment_method_type: data.payment_method_type,
          payment_method_id: data.payment_method_id,
          can_view: data.can_view ?? true,
          can_transact: data.can_transact ?? false,
          granted_by: user.id
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['my-permissions'] });
    }
  });

  // Update permission
  const updatePermission = useMutation({
    mutationFn: async (data: UpdatePermissionData) => {
      const { error } = await supabase
        .from('payment_method_permissions')
        .update({
          can_view: data.can_view,
          can_transact: data.can_transact
        })
        .eq('id', data.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['my-permissions'] });
    }
  });

  // Delete permission
  const deletePermission = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('payment_method_permissions')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['my-permissions'] });
    }
  });

  // Helper function to check if current user can view a payment method
  // For wallets, also consider owner_id (children automatically see their own wallets)
  const canViewPaymentMethod = (type: PaymentMethodType, id: string, ownerId?: string | null): boolean => {
    if (isParentOrAdmin) return true;
    // If this is a wallet owned by the current user, they can view it
    if (type === 'wallet' && ownerId && user?.id && ownerId === user.id) return true;
    return permissions.some(
      p => p.payment_method_type === type && p.payment_method_id === id && p.can_view
    );
  };

  // Helper function to check if current user can transact on a payment method
  // For wallets, also consider owner_id (children can transact on their own wallets)
  const canTransactPaymentMethod = (type: PaymentMethodType, id: string, ownerId?: string | null): boolean => {
    if (isParentOrAdmin) return true;
    // If this is a wallet owned by the current user, they can transact on it
    if (type === 'wallet' && ownerId && user?.id && ownerId === user.id) return true;
    return permissions.some(
      p => p.payment_method_type === type && p.payment_method_id === id && p.can_transact
    );
  };

  // Get permissions for a specific user
  const getPermissionsForUser = (userId: string) => {
    return permissions.filter(p => p.user_id === userId);
  };

  return {
    permissions,
    isLoadingPermissions,
    isAdmin,
    isParent,
    isChild,
    isParentOrAdmin,
    userRoles,
    canViewPaymentMethod,
    canTransactPaymentMethod,
    getPermissionsForUser,
    createPermission,
    updatePermission,
    deletePermission
  };
}
