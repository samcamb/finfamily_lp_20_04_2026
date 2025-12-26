import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Loader2, Shield, Building2, CreditCard, Wallet as WalletIcon, Eye, HandCoins, Crown, User, Users, Baby } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useMembers, Member } from '@/hooks/useMembers';
import { useUserRoles } from '@/hooks/useUserRoles';
import { usePermissions, Permission } from '@/hooks/usePermissions';
import { useAllPaymentMethods, Wallet } from '@/hooks/usePaymentMethods';
import { toast } from 'sonner';
import { Database } from '@/integrations/supabase/types';

type PaymentMethodType = Database['public']['Enums']['payment_method_type'];
type AppRole = Database['public']['Enums']['app_role'];

const roleLabels: Record<AppRole, { label: string; icon: typeof Crown }> = {
  admin: { label: 'Administrador', icon: Crown },
  parent: { label: 'Pai/Mãe', icon: Users },
  member: { label: 'Membro', icon: User },
  child: { label: 'Filho(a)', icon: Baby }
};

const paymentMethodIcons = {
  bank_account: Building2,
  credit_card: CreditCard,
  wallet: WalletIcon
};

export function MemberPermissions() {
  const { profile } = useAuth();
  const { members, isLoading: membersLoading } = useMembers();
  const { memberRoles, updateRole, getRoleForUser } = useUserRoles();
  const { 
    permissions, 
    isLoadingPermissions, 
    isAdmin,
    createPermission, 
    updatePermission, 
    deletePermission,
    getPermissionsForUser 
  } = usePermissions();
  const { allMethods: paymentMethods } = useAllPaymentMethods();

  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // Filter to only show children for permission management
  const childMembers = members.filter(m => {
    const role = getRoleForUser(m.id);
    return role === 'child';
  });

  const handleRoleChange = async (memberId: string, newRole: AppRole) => {
    if (memberId === profile?.id && newRole !== 'admin') {
      toast.error('Você não pode remover seu próprio papel de administrador');
      return;
    }
    
    setIsUpdating(true);
    try {
      await updateRole.mutateAsync({ userId: memberId, role: newRole });
      toast.success('Papel atualizado com sucesso');
    } catch (error: any) {
      toast.error('Erro ao atualizar papel: ' + error.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTogglePermission = async (
    userId: string,
    methodType: PaymentMethodType,
    methodId: string,
    permType: 'view' | 'transact',
    currentValue: boolean
  ) => {
    const existingPerm = permissions.find(
      p => p.user_id === userId && p.payment_method_type === methodType && p.payment_method_id === methodId
    );

    setIsUpdating(true);
    try {
      if (existingPerm) {
        if (permType === 'view' && currentValue) {
          // Removing view permission also removes transact
          await deletePermission.mutateAsync(existingPerm.id);
        } else {
          await updatePermission.mutateAsync({
            id: existingPerm.id,
            can_view: permType === 'view' ? !currentValue : existingPerm.can_view,
            can_transact: permType === 'transact' ? !currentValue : existingPerm.can_transact
          });
        }
      } else if (permType === 'view' && !currentValue) {
        // Creating new permission
        await createPermission.mutateAsync({
          user_id: userId,
          payment_method_type: methodType,
          payment_method_id: methodId,
          can_view: true,
          can_transact: false
        });
      }
      toast.success('Permissão atualizada');
    } catch (error: any) {
      toast.error('Erro ao atualizar permissão: ' + error.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const getPermission = (userId: string, methodType: PaymentMethodType, methodId: string): Permission | undefined => {
    return permissions.find(
      p => p.user_id === userId && p.payment_method_type === methodType && p.payment_method_id === methodId
    );
  };

  if (membersLoading || isLoadingPermissions) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Role Management Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Gerenciar Papéis
          </CardTitle>
          <CardDescription>
            Defina o papel de cada membro da família
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {members.map((member) => {
              const currentRole = getRoleForUser(member.id) || 'member';
              const RoleIcon = roleLabels[currentRole]?.icon || User;
              
              return (
                <div 
                  key={member.id} 
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={member.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {member.first_name?.charAt(0).toUpperCase() || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">
                        {member.first_name || 'Sem nome'}
                        {member.id === profile?.id && (
                          <span className="text-muted-foreground ml-1">(você)</span>
                        )}
                      </p>
                      <Badge variant="outline" className="mt-1">
                        <RoleIcon className="h-3 w-3 mr-1" />
                        {roleLabels[currentRole]?.label || 'Membro'}
                      </Badge>
                    </div>
                  </div>
                  
                  {isAdmin && member.id !== profile?.id && (
                    <Select 
                      value={currentRole} 
                      onValueChange={(value) => handleRoleChange(member.id, value as AppRole)}
                      disabled={isUpdating}
                    >
                      <SelectTrigger className="w-[140px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">
                          <div className="flex items-center gap-2">
                            <Crown className="h-4 w-4" />
                            Administrador
                          </div>
                        </SelectItem>
                        <SelectItem value="parent">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4" />
                            Pai/Mãe
                          </div>
                        </SelectItem>
                        <SelectItem value="member">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4" />
                            Membro
                          </div>
                        </SelectItem>
                        <SelectItem value="child">
                          <div className="flex items-center gap-2">
                            <Baby className="h-4 w-4" />
                            Filho(a)
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Permissions for Children */}
      {childMembers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Permissões dos Filhos
            </CardTitle>
            <CardDescription>
              Configure quais contas e cartões cada filho pode visualizar ou usar
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {childMembers.map((child) => (
                <div key={child.id} className="space-y-4">
                  <div className="flex items-center gap-3 pb-2 border-b">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={child.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-sm">
                        {child.first_name?.charAt(0).toUpperCase() || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-medium">{child.first_name || 'Sem nome'}</span>
                  </div>
                  
                  <div className="grid gap-2">
                    {paymentMethods
                      // Filter out wallets that belong to this child (they already have automatic access)
                      .filter(method => {
                        if (method.type === 'wallet') {
                          const wallet = method.data as Wallet;
                          return wallet.owner_id !== child.id;
                        }
                        return true;
                      })
                      .map((method) => {
                        const Icon = paymentMethodIcons[method.type];
                        const perm = getPermission(child.id, method.type, method.data.id);
                        const canView = perm?.can_view ?? false;
                        const canTransact = perm?.can_transact ?? false;
                        
                        // Check if wallet belongs to another child
                        const isOtherChildWallet = method.type === 'wallet' && 
                          (method.data as Wallet).owner_id && 
                          (method.data as Wallet).owner_id !== child.id;
                        
                        const walletOwner = method.type === 'wallet' && (method.data as Wallet).owner_id
                          ? members.find(m => m.id === (method.data as Wallet).owner_id)
                          : null;
                        
                        return (
                          <div 
                            key={`${method.type}-${method.data.id}`}
                            className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-background">
                                <Icon className="h-4 w-4 text-muted-foreground" />
                              </div>
                              <div>
                                <p className="text-sm font-medium">{method.data.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {method.type === 'bank_account' && 'Conta Bancária'}
                                  {method.type === 'credit_card' && 'Cartão de Crédito'}
                                  {method.type === 'wallet' && (
                                    walletOwner 
                                      ? `Carteira de ${walletOwner.first_name}` 
                                      : 'Carteira Compartilhada'
                                  )}
                                </p>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-4">
                              <div className="flex items-center gap-2">
                                <Eye className="h-4 w-4 text-muted-foreground" />
                                <Switch
                                  checked={canView}
                                  onCheckedChange={() => handleTogglePermission(
                                    child.id, method.type, method.data.id, 'view', canView
                                  )}
                                  disabled={isUpdating}
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <HandCoins className="h-4 w-4 text-muted-foreground" />
                                <Switch
                                  checked={canTransact}
                                  onCheckedChange={() => handleTogglePermission(
                                    child.id, method.type, method.data.id, 'transact', canTransact
                                  )}
                                  disabled={isUpdating || !canView}
                                />
                              </div>
                            </div>
                          </div>
                        );
                    })}
                    
                    {/* Show wallets that belong to this child */}
                    {paymentMethods
                      .filter(m => m.type === 'wallet' && (m.data as Wallet).owner_id === child.id)
                      .map(method => (
                        <div 
                          key={`owned-${method.data.id}`}
                          className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/20"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                              <WalletIcon className="h-4 w-4 text-primary" />
                            </div>
                            <div>
                              <p className="text-sm font-medium">{method.data.name}</p>
                              <p className="text-xs text-primary">Carteira própria (acesso automático)</p>
                            </div>
                          </div>
                          <Badge variant="secondary">Dono</Badge>
                        </div>
                      ))
                    }
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {childMembers.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <Baby className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>Nenhum filho cadastrado</p>
            <p className="text-sm">Altere o papel de um membro para "Filho(a)" para gerenciar suas permissões</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
