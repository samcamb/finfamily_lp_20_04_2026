import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useHousehold } from '@/hooks/useHousehold';
import { useMembers } from '@/hooks/useMembers';
import { useInvites } from '@/hooks/useInvites';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Crown, User, UserPlus, Clock, Trash2, Copy, Users, Baby } from 'lucide-react';
import { InviteMemberDialog } from './InviteMemberDialog';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { TIMEZONE_OPTIONS, DEFAULT_TIMEZONE } from '@/lib/datetime';

export function HouseholdSettings() {
  const { profile } = useAuth();
  const { household, isLoading: householdLoading } = useHousehold();
  const { members, isLoading: membersLoading } = useMembers();
  const { pendingInvites, isLoading: invitesLoading, deleteInvite } = useInvites();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [householdName, setHouseholdName] = useState('');
  const [timezone, setTimezone] = useState<string>(DEFAULT_TIMEZONE);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);

  useEffect(() => {
    if (household?.name) setHouseholdName(household.name);
    if ((household as any)?.timezone) setTimezone((household as any).timezone);
  }, [household?.name, (household as any)?.timezone]);

  const handleSave = async () => {
    if (!household) return;
    
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('households')
        .update({ name: householdName.trim(), timezone } as any)
        .eq('id', household.id);

      if (error) throw error;

      toast({
        title: 'Household atualizado',
        description: 'O nome foi alterado com sucesso.'
      });
    } catch (error: any) {
      toast({
        title: 'Erro ao salvar',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteInvite = async (id: string) => {
    try {
      await deleteInvite.mutateAsync(id);
      toast({ title: 'Convite removido' });
    } catch (error: any) {
      toast({ title: 'Erro ao remover', description: error.message, variant: 'destructive' });
    }
  };

  const handleCopyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast({ title: 'Código copiado!' });
  };

  if (householdLoading) {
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
      <Card>
        <CardHeader>
          <CardTitle>Household</CardTitle>
          <CardDescription>
            Gerencie as informações da sua casa
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="household-name">Nome do Household</Label>
            <Input
              id="household-name"
              placeholder="Nome da casa"
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="household-tz">Fuso horário</Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger id="household-tz">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONE_OPTIONS.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Usado para formatar datas e horários exibidos no app. Padrão: Brasília (GMT-3).
            </p>
          </div>

          <Button onClick={handleSave} disabled={isLoading || !householdName.trim()}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Membros</CardTitle>
            <CardDescription>
              {members.length} {members.length === 1 ? 'membro' : 'membros'} no household
            </CardDescription>
          </div>
          {(household?.plan_tier === 'private' || household?.plan_tier === 'master') ? (
            <Button size="sm" onClick={() => setInviteDialogOpen(true)}>
              <UserPlus className="h-4 w-4 mr-1" /> Convidar
            </Button>
          ) : (
            <div className="flex flex-col items-end gap-1">
              <Badge variant="outline" className="text-xs border-blue-500/30 text-blue-400">
                Plano {household?.plan_tier === 'essential' || household?.plan_tier === 'pro' ? 'Essential'
                  : household?.plan_tier === 'direct' ? 'Direct'
                  : 'Free'}
              </Badge>
              <p className="text-xs text-muted-foreground">
                Para adicionar membros, faça upgrade para o plano Private.
              </p>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {membersLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-3">
              {members.map((member) => (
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
                    </div>
                  </div>
                  <Badge variant={member.role === 'admin' ? 'default' : member.role === 'parent' ? 'secondary' : 'outline'}>
                    {member.role === 'admin' && <><Crown className="h-3 w-3 mr-1" /> Admin</>}
                    {member.role === 'parent' && <><Users className="h-3 w-3 mr-1" /> Pai/Mãe</>}
                    {member.role === 'child' && <><Baby className="h-3 w-3 mr-1" /> Filho(a)</>}
                    {member.role === 'member' && <><User className="h-3 w-3 mr-1" /> Membro</>}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Invites */}
      {pendingInvites.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Convites Pendentes
            </CardTitle>
            <CardDescription>
              {pendingInvites.length} convite(s) aguardando aceitação
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingInvites.map((invite) => (
                <div 
                  key={invite.id} 
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                >
                  <div>
                    <p className="font-medium">{invite.email}</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="font-mono bg-background px-2 py-0.5 rounded">{invite.code}</span>
                      <span>•</span>
                      <span>Expira {formatDistanceToNow(new Date(invite.expires_at), { addSuffix: true, locale: ptBR })}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => handleCopyCode(invite.code)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="text-destructive"
                      onClick={() => handleDeleteInvite(invite.id)}
                      disabled={deleteInvite.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <InviteMemberDialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen} />
    </div>
  );
}
