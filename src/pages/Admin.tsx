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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Shield, Users, Plus, Check, X, ArrowLeft, Copy, Mail, UserPlus, Eye, EyeOff, LogIn } from 'lucide-react';
import finFamilyLogo from '@/assets/FinFamily_logo_horizontal.png';

interface AdminUser {
  id: string;
  email: string;
  created_at: string;
}

interface AdminProfile {
  id: string;
  first_name: string | null;
  household_id: string | null;
}

interface AdminHousehold {
  id: string;
  name: string;
  plan_tier: string;
  is_authorized: boolean;
  created_at: string;
  created_by: string | null;
}

interface AdminRole {
  user_id: string;
  role: string;
}

export default function Admin() {
  const { user, isLoading: authLoading, isSuperAdmin } = useAuth();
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

  // Create User dialog state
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
    if (!authLoading && (!user || !isSuperAdmin)) {
      navigate('/dashboard');
    }
  }, [user, isSuperAdmin, authLoading, navigate]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-list-users', {
        body: { action: 'list' },
      });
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

  useEffect(() => {
    if (isSuperAdmin) {
      fetchData();
    }
  }, [isSuperAdmin]);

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
      if (data.invite_code) {
        setCreatedInviteCode(data.invite_code);
      } else {
        handleCloseCreateDialog();
      }
      toast({ title: 'Família criada!' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const handleCloseCreateDialog = () => {
    setNewHouseholdName('');
    setNewHouseholdEmail('');
    setNewHouseholdPlan('free');
    setCreatedInviteCode(null);
    setCopied(false);
    setCreateDialogOpen(false);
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
        body: {
          action: 'create_user',
          email: newUserEmail.trim(),
          password: newUserPassword,
          first_name: newUserName.trim(),
          household_id: newUserHousehold,
          role: newUserRole,
        },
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
    setNewUserName('');
    setNewUserEmail('');
    setNewUserPassword('');
    setNewUserHousehold('');
    setNewUserRole('parent');
    setCreatedUser(null);
    setShowPassword(false);
    setCreateUserOpen(false);
  };

  const getProfileForUser = (userId: string) => profiles.find(p => p.id === userId);
  const getHouseholdName = (householdId: string | null) => {
    if (!householdId) return '—';
    return households.find(h => h.id === householdId)?.name || '—';
  };
  const getUserRole = (userId: string) => {
    const r = roles.find(r => r.user_id === userId);
    return r?.role || 'member';
  };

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

  if (authLoading || !isSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a1120]">
        <Loader2 className="h-8 w-8 animate-spin text-[#d4af50]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a1120] text-white">
      {/* Header */}
      <header className="bg-[#0d1829]/90 backdrop-blur-md border-b border-white/10 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/dashboard">
              <img src={finFamilyLogo} alt="FinFamily" className="h-8 w-auto" />
            </Link>
            <div className="flex items-center gap-2 bg-[#d4af50]/10 border border-[#d4af50]/30 px-3 py-1 rounded-full">
              <Shield className="h-4 w-4 text-[#d4af50]" />
              <span className="text-[#d4af50] text-sm font-semibold">Admin</span>
            </div>
          </div>
          <Link to="/dashboard">
            <Button variant="ghost" className="text-slate-400 hover:text-white">
              <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#d4af50]" />
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-5">
                <p className="text-slate-400 text-sm">Total Famílias</p>
                <p className="text-3xl font-bold text-white mt-1">{households.length}</p>
              </div>
              <div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-5">
                <p className="text-slate-400 text-sm">Total Usuários</p>
                <p className="text-3xl font-bold text-white mt-1">{users.length}</p>
              </div>
              <div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl p-5">
                <p className="text-slate-400 text-sm">Famílias Autorizadas</p>
                <p className="text-3xl font-bold text-[#d4af50] mt-1">{households.filter(h => h.is_authorized).length}</p>
              </div>
            </div>

            {/* Households */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>
                  <Users className="inline h-5 w-5 mr-2 text-[#d4af50]" />
                  Famílias
                </h2>
                <Dialog open={createDialogOpen} onOpenChange={(open) => { if (!open) handleCloseCreateDialog(); else setCreateDialogOpen(true); }}>
                  <DialogTrigger asChild>
                    <Button className="bg-[#d4af50] text-[#0a1120] hover:bg-[#e0c068]">
                      <Plus className="h-4 w-4 mr-2" /> Nova Família
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-[#0d1829] border-white/10 text-white">
                    <DialogHeader>
                      <DialogTitle className="text-white">
                        {createdInviteCode ? 'Família Criada!' : 'Criar Nova Família'}
                      </DialogTitle>
                    </DialogHeader>

                    {createdInviteCode ? (
                      <div className="space-y-4">
                        <div className="p-4 rounded-lg bg-white/5 border border-[#d4af50]/20 text-center">
                          <p className="text-sm text-slate-400 mb-2">Código do convite</p>
                          <p className="text-3xl font-mono font-bold tracking-wider text-[#d4af50]">{createdInviteCode}</p>
                          <p className="text-xs text-slate-400 mt-2">
                            Válido por 30 dias • Para: {newHouseholdEmail}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button onClick={handleCopyCode} variant="outline" className="flex-1 border-white/10 text-white hover:bg-white/5">
                            {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                            {copied ? 'Copiado!' : 'Copiar Código'}
                          </Button>
                          <Button onClick={handleCloseCreateDialog} className="bg-[#d4af50] text-[#0a1120] hover:bg-[#e0c068]">
                            Fechar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-slate-300">Nome da Família</Label>
                          <Input
                            value={newHouseholdName}
                            onChange={(e) => setNewHouseholdName(e.target.value)}
                            placeholder="Ex: Família Silva"
                            className="bg-white/5 border-white/10 text-white"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-slate-300">Email do responsável</Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                            <Input
                              value={newHouseholdEmail}
                              onChange={(e) => setNewHouseholdEmail(e.target.value)}
                              type="email"
                              placeholder="pai@email.com"
                              className="bg-white/5 border-white/10 text-white pl-10"
                            />
                          </div>
                          <p className="text-xs text-slate-500">Opcional. Se informado, um código de convite será gerado.</p>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-slate-300">Plano</Label>
                          <Select value={newHouseholdPlan} onValueChange={setNewHouseholdPlan}>
                            <SelectTrigger className="bg-white/5 border-white/10 text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-[#0d1829] border-white/10">
                              <SelectItem value="free">Free</SelectItem>
                              <SelectItem value="essential">Essential</SelectItem>
                              <SelectItem value="direct">Direct</SelectItem>
                              <SelectItem value="private">Private</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          onClick={createHousehold}
                          disabled={creating}
                          className="w-full bg-[#d4af50] text-[#0a1120] hover:bg-[#e0c068]"
                        >
                          {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Criar Família
                        </Button>
                      </div>
                    )}
                  </DialogContent>
                </Dialog>
              </div>

              <div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-white/5">
                      <TableHead className="text-slate-400">Nome</TableHead>
                      <TableHead className="text-slate-400">Plano</TableHead>
                      <TableHead className="text-slate-400">Membros</TableHead>
                      <TableHead className="text-slate-400">Status</TableHead>
                      <TableHead className="text-slate-400">Criado em</TableHead>
                      <TableHead className="text-slate-400 text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {households.map((h) => (
                      <TableRow key={h.id} className="border-white/10 hover:bg-white/5">
                        <TableCell className="text-white font-medium">{h.name}</TableCell>
                        <TableCell>
                          <Select
                            value={h.plan_tier}
                            onValueChange={(val) => updatePlan(h.id, val)}
                          >
                            <SelectTrigger className="w-24 h-8 bg-white/5 border-white/10 text-white text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-[#0d1829] border-white/10">
                              <SelectItem value="free">Free</SelectItem>
                              <SelectItem value="essential">Essential</SelectItem>
                              <SelectItem value="direct">Direct</SelectItem>
                              <SelectItem value="private">Private</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-slate-300">{getMembersCount(h.id)}</TableCell>
                        <TableCell>
                          <Badge variant={h.is_authorized ? 'default' : 'destructive'} className={h.is_authorized ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : ''}>
                            {h.is_authorized ? 'Autorizado' : 'Bloqueado'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-slate-400 text-sm">
                          {new Date(h.created_at).toLocaleDateString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleImpersonate(h)}
                              className="text-[#d4af50] hover:text-[#e0c068] hover:bg-[#d4af50]/10"
                              title="Entrar como Personal Banker"
                            >
                              <LogIn className="h-4 w-4 mr-1" />
                              Entrar como
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleAuthorization(h.id, h.is_authorized)}
                              className={h.is_authorized ? 'text-red-400 hover:text-red-300 hover:bg-red-500/10' : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10'}
                            >
                              {h.is_authorized ? <X className="h-4 w-4 mr-1" /> : <Check className="h-4 w-4 mr-1" />}
                              {h.is_authorized ? 'Bloquear' : 'Autorizar'}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>

            {/* Users */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>
                  <Shield className="inline h-5 w-5 mr-2 text-[#d4af50]" />
                  Usuários
                </h2>
                <Dialog open={createUserOpen} onOpenChange={(open) => { if (!open) handleCloseCreateUserDialog(); else setCreateUserOpen(true); }}>
                  <DialogTrigger asChild>
                    <Button className="bg-[#d4af50] text-[#0a1120] hover:bg-[#e0c068]">
                      <UserPlus className="h-4 w-4 mr-2" /> Criar Conta
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-[#0d1829] border-white/10 text-white">
                    <DialogHeader>
                      <DialogTitle className="text-white">
                        {createdUser ? 'Conta Criada!' : 'Criar Conta de Cliente'}
                      </DialogTitle>
                    </DialogHeader>

                    {createdUser ? (
                      <div className="space-y-4">
                        <div className="p-4 rounded-lg bg-white/5 border border-emerald-500/20 text-center space-y-3">
                          <div className="flex items-center justify-center gap-2 text-emerald-400">
                            <Check className="h-5 w-5" />
                            <span className="font-semibold">Conta criada com sucesso!</span>
                          </div>
                          <div className="text-left space-y-2">
                            <div>
                              <p className="text-xs text-slate-400">Email</p>
                              <p className="text-white font-mono">{createdUser.email}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-400">Senha</p>
                              <p className="text-white font-mono">{createdUser.password}</p>
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 text-center">
                          O cliente já pode fazer login em /auth com essas credenciais.
                        </p>
                        <Button onClick={handleCloseCreateUserDialog} className="w-full bg-[#d4af50] text-[#0a1120] hover:bg-[#e0c068]">
                          Fechar
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-slate-300">Nome</Label>
                          <Input
                            value={newUserName}
                            onChange={(e) => setNewUserName(e.target.value)}
                            placeholder="Nome do cliente"
                            className="bg-white/5 border-white/10 text-white"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-slate-300">Email</Label>
                          <Input
                            value={newUserEmail}
                            onChange={(e) => setNewUserEmail(e.target.value)}
                            type="email"
                            placeholder="cliente@email.com"
                            className="bg-white/5 border-white/10 text-white"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-slate-300">Senha</Label>
                          <div className="relative">
                            <Input
                              value={newUserPassword}
                              onChange={(e) => setNewUserPassword(e.target.value)}
                              type={showPassword ? 'text' : 'password'}
                              placeholder="Senha inicial"
                              className="bg-white/5 border-white/10 text-white pr-10"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-slate-300">Família</Label>
                          <Select value={newUserHousehold} onValueChange={setNewUserHousehold}>
                            <SelectTrigger className="bg-white/5 border-white/10 text-white">
                              <SelectValue placeholder="Selecionar família" />
                            </SelectTrigger>
                            <SelectContent className="bg-[#0d1829] border-white/10">
                              {households.map((h) => (
                                <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-slate-300">Papel</Label>
                          <Select value={newUserRole} onValueChange={setNewUserRole}>
                            <SelectTrigger className="bg-white/5 border-white/10 text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-[#0d1829] border-white/10">
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="parent">Pai/Mãe</SelectItem>
                              <SelectItem value="member">Membro</SelectItem>
                              <SelectItem value="child">Filho(a)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          onClick={createUser}
                          disabled={creatingUser || !newUserEmail || !newUserPassword || !newUserHousehold}
                          className="w-full bg-[#d4af50] text-[#0a1120] hover:bg-[#e0c068]"
                        >
                          {creatingUser && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Criar Conta
                        </Button>
                      </div>
                    )}
                  </DialogContent>
                </Dialog>
              </div>
              <div className="bg-white/5 backdrop-blur border border-white/10 rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-white/5">
                      <TableHead className="text-slate-400">Nome</TableHead>
                      <TableHead className="text-slate-400">Email</TableHead>
                      <TableHead className="text-slate-400">Família</TableHead>
                      <TableHead className="text-slate-400">Papel</TableHead>
                      <TableHead className="text-slate-400">Registrado em</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => {
                      const profile = getProfileForUser(u.id);
                      return (
                        <TableRow key={u.id} className="border-white/10 hover:bg-white/5">
                          <TableCell className="text-white font-medium">{profile?.first_name || '—'}</TableCell>
                          <TableCell className="text-slate-300">{u.email}</TableCell>
                          <TableCell className="text-slate-300">{getHouseholdName(profile?.household_id || null)}</TableCell>
                          <TableCell>
                            <Select
                              value={getUserRole(u.id)}
                              onValueChange={(val) => updateUserRole(u.id, val)}
                            >
                              <SelectTrigger className="w-28 h-8 bg-white/5 border-white/10 text-white text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-[#0d1829] border-white/10">
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="parent">Pai/Mãe</SelectItem>
                                <SelectItem value="member">Membro</SelectItem>
                                <SelectItem value="child">Filho(a)</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-slate-400 text-sm">
                            {new Date(u.created_at).toLocaleDateString('pt-BR')}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
