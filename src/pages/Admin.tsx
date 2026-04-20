import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useImpersonation } from '@/contexts/ImpersonationContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Shield, Users, Plus, Check, X, ArrowLeft, Copy, Mail, UserPlus, Eye, EyeOff, LogIn, Trash2 } from 'lucide-react';

interface AdminUser { id: string; email: string; created_at: string; }
interface AdminProfile { id: string; first_name: string | null; household_id: string | null; }
interface AdminHousehold { id: string; name: string; plan_tier: string; is_authorized: boolean; created_at: string; created_by: string | null; }
interface AdminRole { user_id: string; role: string; }

export default function Admin() {
  const { user, isLoading: authLoading, isSuperAdmin, isAdmin } = useAuth();
  const { enter: enterImpersonation } = useImpersonation();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [households, setHouseholds] = useState<AdminHousehold[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [newHouseholdName, setNewHouseholdName] = useState('');
  const [newHouseholdEmail, setNewHouseholdEmail] = useState('');
  const [newHouseholdPlan, setNewHouseholdPlan] = useState('free');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createdInviteCode, setCreatedInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserHousehold, setNewUserHousehold] = useState('');
  const [newUserRole, setNewUserRole] = useState('parent');
  const [showPassword, setShowPassword] = useState(false);
  const [createdUser, setCreatedUser] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      navigate('/dashboard');
    }
  }, [user, isAdmin, authLoading, navigate]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-list-users', { body: { action: 'list' } });
      if (error) throw error;
      setUsers(data.users || []);
      setProfiles(data.profiles || []);
      setHouseholds(data.households || []);
      setRoles(data.roles || []);
    } catch (err: any) {
      toast({ title: 'Erro ao carregar dados', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (isAdmin) fetchData(); }, [isAdmin]);

  const handleImpersonate = (h: AdminHousehold) => {
    enterImpersonation(h.id, h.name);
    toast({ title: `Entrando como Personal Banker em ${h.name}` });
    navigate('/dashboard');
  };

  const toggleAuthorization = async (householdId: string, currentValue: boolean) => {
    try {
      const { error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'update_household', household_id: householdId, is_authorized: !currentValue },
      });
      if (error) throw error;
      setHouseholds(prev => prev.map(h => h.id === householdId ? { ...h, is_authorized: !currentValue } : h));
      toast({ title: !currentValue ? 'Família autorizada' : 'Família bloqueada' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  const updatePlan = async (householdId: string, planTier: string) => {
    try {
      const { error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'update_household', household_id: householdId, plan_tier: planTier },
      });
      if (error) throw error;
      setHouseholds(prev => prev.map(h => h.id === householdId ? { ...h, plan_tier: planTier } : h));
      toast({ title: 'Plano atualizado' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  const createHousehold = async () => {
    if (!newHouseholdName.trim()) return;
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'create_household', name: newHouseholdName, plan_tier: newHouseholdPlan, email: newHouseholdEmail.trim() || undefined },
      });
      if (error) throw error;
      setHouseholds(prev => [...prev, data.household]);
      if (data.invite_code) setCreatedInviteCode(data.invite_code);
      else handleCloseCreateDialog();
      toast({ title: 'Família criada!' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const handleCloseCreateDialog = () => {
    setNewHouseholdName(''); setNewHouseholdEmail(''); setNewHouseholdPlan('free');
    setCreatedInviteCode(null); setCopied(false); setCreateDialogOpen(false);
  };

  const handleCopyCode = async () => {
    if (!createdInviteCode) return;
    await navigator.clipboard.writeText(createdInviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: 'Código copiado!' });
  };

  const createUser = async () => {
    if (!newUserEmail.trim() || !newUserPassword.trim() || !newUserHousehold) return;
    setCreatingUser(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'create_user', email: newUserEmail.trim(), password: newUserPassword,
          first_name: newUserName.trim(), household_id: newUserHousehold, role: newUserRole },
      });
      if (error) throw error;
      setCreatedUser({ email: newUserEmail.trim(), password: newUserPassword });
      toast({ title: 'Conta criada com sucesso!' });
      fetchData();
    } catch (err: any) {
      toast({ title: 'Erro ao criar conta', description: err.message, variant: 'destructive' });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleCloseCreateUserDialog = () => {
    setNewUserName(''); setNewUserEmail(''); setNewUserPassword('');
    setNewUserHousehold(''); setNewUserRole('parent'); setCreatedUser(null);
    setShowPassword(false); setCreateUserOpen(false);
  };

  const deleteHousehold = async (h: AdminHousehold) => {
    try {
      const { error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'delete_household', household_id: h.id },
      });
      if (error) throw error;
      toast({ title: 'Família removida' });
      fetchData();
    } catch (err: any) {
      toast({ title: 'Erro ao remover', description: err.message, variant: 'destructive' });
    }
  };

  const deleteUser = async (u: AdminUser) => {
    try {
      const { error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'delete_user', user_id: u.id },
      });
      if (error) throw error;
      toast({ title: 'Usuário removido' });
      fetchData();
    } catch (err: any) {
      toast({ title: 'Erro ao remover', description: err.message, variant: 'destructive' });
    }
  };

  const getProfileForUser = (userId: string) => profiles.find(p => p.id === userId);
  const getHouseholdName = (householdId: string | null) => {
    if (!householdId) return '—';
    return households.find(h => h.id === householdId)?.name || '—';
  };
  const getUserRole = (userId: string) => roles.find(r => r.user_id === userId)?.role || 'member';

  const updateUserRole = async (userId: string, newRole: string) => {
    try {
      const { error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'update_role', user_id: userId, role: newRole },
      });
      if (error) throw error;
      setRoles(prev => prev.map(r => r.user_id === userId ? { ...r, role: newRole } : r));
      toast({ title: 'Papel atualizado' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  const getMembersCount = (householdId: string) => profiles.filter(p => p.household_id === householdId).length;

  if (authLoading || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-card border-b border-border px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/30 px-3 py-1 rounded-full">
              <Shield className="h-4 w-4 text-primary" />
              <span className="text-primary text-sm font-semibold">
                {isSuperAdmin ? 'Super Admin' : 'Admin'}
              </span>
            </div>
            <h1 className="text-xl font-semibold">Painel Administrativo</h1>
          </div>
          <Link to="/settings">
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="p-5">
                <p className="text-muted-foreground text-sm">Total Famílias</p>
                <p className="text-3xl font-bold mt-1">{households.length}</p>
              </Card>
              <Card className="p-5">
                <p className="text-muted-foreground text-sm">Total Usuários</p>
                <p className="text-3xl font-bold mt-1">{users.length}</p>
              </Card>
              <Card className="p-5">
                <p className="text-muted-foreground text-sm">Famílias Autorizadas</p>
                <p className="text-3xl font-bold text-primary mt-1">{households.filter(h => h.is_authorized).length}</p>
              </Card>
            </div>

            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" /> Famílias
                </h2>
                {isSuperAdmin && (
                  <Dialog open={createDialogOpen} onOpenChange={(open) => { if (!open) handleCloseCreateDialog(); else setCreateDialogOpen(true); }}>
                    <DialogTrigger asChild>
                      <Button><Plus className="h-4 w-4 mr-2" /> Nova Família</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>{createdInviteCode ? 'Família Criada!' : 'Criar Nova Família'}</DialogTitle>
                      </DialogHeader>
                      {createdInviteCode ? (
                        <div className="space-y-4">
                          <div className="p-4 rounded-lg bg-muted text-center">
                            <p className="text-sm text-muted-foreground mb-2">Código do convite</p>
                            <p className="text-3xl font-mono font-bold tracking-wider text-primary">{createdInviteCode}</p>
                            <p className="text-xs text-muted-foreground mt-2">Válido por 30 dias • Para: {newHouseholdEmail}</p>
                          </div>
                          <div className="flex gap-2">
                            <Button onClick={handleCopyCode} variant="outline" className="flex-1">
                              {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                              {copied ? 'Copiado!' : 'Copiar Código'}
                            </Button>
                            <Button onClick={handleCloseCreateDialog}>Fechar</Button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Nome da Família</Label>
                            <Input value={newHouseholdName} onChange={(e) => setNewHouseholdName(e.target.value)} placeholder="Ex: Família Silva" />
                          </div>
                          <div className="space-y-2">
                            <Label>Email do responsável</Label>
                            <div className="relative">
                              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                              <Input value={newHouseholdEmail} onChange={(e) => setNewHouseholdEmail(e.target.value)} type="email" placeholder="pai@email.com" className="pl-10" />
                            </div>
                            <p className="text-xs text-muted-foreground">Opcional. Se informado, um código de convite será gerado.</p>
                          </div>
                          <div className="space-y-2">
                            <Label>Plano</Label>
                            <Select value={newHouseholdPlan} onValueChange={setNewHouseholdPlan}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="free">Free</SelectItem>
                                <SelectItem value="essential">Essential</SelectItem>
                                <SelectItem value="direct">Direct</SelectItem>
                                <SelectItem value="private">Private</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <Button onClick={createHousehold} disabled={creating} className="w-full">
                            {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Criar Família
                          </Button>
                        </div>
                      )}
                    </DialogContent>
                  </Dialog>
                )}
              </div>

              <Card className="overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Plano</TableHead>
                      <TableHead>Membros</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Criado em</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {households.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell className="font-medium">{h.name}</TableCell>
                        <TableCell>
                          <Select value={h.plan_tier} onValueChange={(val) => updatePlan(h.id, val)}>
                            <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="free">Free</SelectItem>
                              <SelectItem value="essential">Essential</SelectItem>
                              <SelectItem value="direct">Direct</SelectItem>
                              <SelectItem value="private">Private</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>{getMembersCount(h.id)}</TableCell>
                        <TableCell>
                          <Badge variant={h.is_authorized ? 'default' : 'destructive'}>
                            {h.is_authorized ? 'Autorizado' : 'Bloqueado'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">{new Date(h.created_at).toLocaleDateString('pt-BR')}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {isSuperAdmin && (
                              <Button size="sm" variant="ghost" onClick={() => handleImpersonate(h)} title="Entrar como Personal Banker">
                                <LogIn className="h-4 w-4 mr-1" /> Entrar como
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => toggleAuthorization(h.id, h.is_authorized)}>
                              {h.is_authorized ? <X className="h-4 w-4 mr-1" /> : <Check className="h-4 w-4 mr-1" />}
                              {h.is_authorized ? 'Bloquear' : 'Autorizar'}
                            </Button>
                            {isSuperAdmin && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="sm" variant="ghost" className="text-destructive">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Excluir família "{h.name}"?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Esta ação remove a família, todos os dados financeiros (transações, contas, cartões, metas, etc.) e desvincula os usuários. Os usuários auth permanecem mas ficam sem família. Esta ação NÃO pode ser desfeita.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => deleteHousehold(h)} className="bg-destructive text-destructive-foreground">
                                      Excluir definitivamente
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </section>

            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" /> Usuários
                </h2>
                <Dialog open={createUserOpen} onOpenChange={(open) => { if (!open) handleCloseCreateUserDialog(); else setCreateUserOpen(true); }}>
                  <DialogTrigger asChild>
                    <Button><UserPlus className="h-4 w-4 mr-2" /> Criar Conta</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{createdUser ? 'Conta Criada!' : 'Criar Conta de Cliente'}</DialogTitle>
                    </DialogHeader>
                    {createdUser ? (
                      <div className="space-y-4">
                        <div className="p-4 rounded-lg bg-muted text-center space-y-3">
                          <div className="flex items-center justify-center gap-2 text-primary">
                            <Check className="h-5 w-5" /><span className="font-semibold">Conta criada com sucesso!</span>
                          </div>
                          <div className="text-left space-y-2">
                            <div><p className="text-xs text-muted-foreground">Email</p><p className="font-mono">{createdUser.email}</p></div>
                            <div><p className="text-xs text-muted-foreground">Senha</p><p className="font-mono">{createdUser.password}</p></div>
                          </div>
                        </div>
                        <Button onClick={handleCloseCreateUserDialog} className="w-full">Fechar</Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-2"><Label>Nome</Label><Input value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="Nome do cliente" /></div>
                        <div className="space-y-2"><Label>Email</Label><Input value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} type="email" placeholder="cliente@email.com" /></div>
                        <div className="space-y-2">
                          <Label>Senha</Label>
                          <div className="relative">
                            <Input value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} type={showPassword ? 'text' : 'password'} placeholder="Senha inicial" className="pr-10" />
                            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Família</Label>
                          <Select value={newUserHousehold} onValueChange={setNewUserHousehold}>
                            <SelectTrigger><SelectValue placeholder="Selecionar família" /></SelectTrigger>
                            <SelectContent>{households.map((h) => (<SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>))}</SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Papel</Label>
                          <Select value={newUserRole} onValueChange={setNewUserRole}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="parent">Pai/Mãe</SelectItem>
                              <SelectItem value="member">Membro</SelectItem>
                              <SelectItem value="child">Filho(a)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button onClick={createUser} disabled={creatingUser || !newUserEmail || !newUserPassword || !newUserHousehold} className="w-full">
                          {creatingUser && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Criar Conta
                        </Button>
                      </div>
                    )}
                  </DialogContent>
                </Dialog>
              </div>
              <Card className="overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Família</TableHead>
                      <TableHead>Papel</TableHead>
                      <TableHead>Registrado em</TableHead>
                      {isSuperAdmin && <TableHead className="text-right">Ações</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => {
                      const profile = getProfileForUser(u.id);
                      return (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{profile?.first_name || '—'}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>{getHouseholdName(profile?.household_id || null)}</TableCell>
                          <TableCell>
                            <Select value={getUserRole(u.id)} onValueChange={(val) => updateUserRole(u.id, val)}>
                              <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="parent">Pai/Mãe</SelectItem>
                                <SelectItem value="member">Membro</SelectItem>
                                <SelectItem value="child">Filho(a)</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">{new Date(u.created_at).toLocaleDateString('pt-BR')}</TableCell>
                          {isSuperAdmin && (
                            <TableCell className="text-right">
                              {u.id !== user?.id && (
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button size="sm" variant="ghost" className="text-destructive">
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Excluir usuário "{u.email}"?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Esta ação remove o usuário do sistema de autenticação, seu perfil e seus papéis. Esta ação NÃO pode ser desfeita.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => deleteUser(u)} className="bg-destructive text-destructive-foreground">
                                        Excluir definitivamente
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
