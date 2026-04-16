import { useState, useMemo } from 'react';
import { Target, Plus, User, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { useHousehold } from '@/hooks/useHousehold';
import { Button } from '@/components/ui/button';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { GoalCard } from '@/components/goals/GoalCard';
import { GoalDialog } from '@/components/goals/GoalDialog';
import { AddFundsDialog } from '@/components/goals/AddFundsDialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  useFinancialGoals, 
  FinancialGoal, 
  CreateGoalData, 
  UpdateGoalData 
} from '@/hooks/useFinancialGoals';
import { useMembers } from '@/hooks/useMembers';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  parent: 'Responsável',
  member: 'Membro',
  child: 'Filho(a)',
};

export default function Goals() {
  const { household } = useHousehold();
  const planKey = (household?.plan_tier || 'free') as string;
  const hasGoals = planKey === 'direct' || planKey === 'private' || planKey === 'master';

  const { goals, isLoading, createGoal, updateGoal, addFunds, deleteGoal } = useFinancialGoals();
  const { members } = useMembers();

  if (household && !hasGoals) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Card className="max-w-md w-full">
            <CardContent className="p-8 text-center space-y-4">
              <div className="mx-auto h-16 w-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <Lock className="h-8 w-8 text-emerald-500" />
              </div>
              <h1 className="text-2xl font-bold">Metas — recurso Direct</h1>
              <p className="text-muted-foreground">
                As Metas Financeiras estão disponíveis a partir do plano <strong>Direct</strong>. Faça upgrade para começar a planejar seus sonhos.
              </p>
              <Link to="/settings">
                <Button>Ver planos</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }
  
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [addFundsDialogOpen, setAddFundsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<FinancialGoal | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');

  const selectedMember = members.find(m => m.id === selectedMemberId);

  // Filter goals by member
  const filteredGoals = useMemo(() => {
    if (selectedMemberId === 'all') {
      return goals;
    }
    if (selectedMemberId === 'shared') {
      return goals.filter(g => !g.created_by);
    }
    return goals.filter(g => g.created_by === selectedMemberId);
  }, [goals, selectedMemberId]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  // KPI calculations based on filtered goals
  const activeGoals = filteredGoals.filter(g => g.status === 'active');
  const totalTarget = activeGoals.reduce((sum, g) => sum + g.target_amount, 0);
  const totalSaved = activeGoals.reduce((sum, g) => sum + g.current_amount, 0);
  const totalRemaining = totalTarget - totalSaved;

  const handleNewGoal = () => {
    setSelectedGoal(null);
    setGoalDialogOpen(true);
  };

  const handleEditGoal = (goal: FinancialGoal) => {
    setSelectedGoal(goal);
    setGoalDialogOpen(true);
  };

  const handleAddFunds = (goal: FinancialGoal) => {
    setSelectedGoal(goal);
    setAddFundsDialogOpen(true);
  };

  const handlePauseGoal = (goal: FinancialGoal) => {
    const newStatus = goal.status === 'paused' ? 'active' : 'paused';
    updateGoal.mutate(
      { id: goal.id, status: newStatus },
      {
        onSuccess: () => {
          toast.success(newStatus === 'paused' ? 'Meta pausada' : 'Meta retomada');
        },
        onError: () => {
          toast.error('Erro ao atualizar meta');
        },
      }
    );
  };

  const handleDeleteGoal = (goal: FinancialGoal) => {
    setSelectedGoal(goal);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (selectedGoal) {
      deleteGoal.mutate(selectedGoal.id, {
        onSuccess: () => {
          toast.success('Meta excluída');
          setDeleteDialogOpen(false);
          setSelectedGoal(null);
        },
        onError: () => {
          toast.error('Erro ao excluir meta');
        },
      });
    }
  };

  const handleSaveGoal = (data: CreateGoalData | UpdateGoalData) => {
    if ('id' in data) {
      updateGoal.mutate(data, {
        onSuccess: () => {
          toast.success('Meta atualizada');
          setGoalDialogOpen(false);
          setSelectedGoal(null);
        },
        onError: () => {
          toast.error('Erro ao atualizar meta');
        },
      });
    } else {
      createGoal.mutate(data, {
        onSuccess: () => {
          toast.success('Meta criada');
          setGoalDialogOpen(false);
        },
        onError: () => {
          toast.error('Erro ao criar meta');
        },
      });
    }
  };

  const handleSaveFunds = (goalId: string, amount: number) => {
    addFunds.mutate(
      { goalId, amount },
      {
        onSuccess: () => {
          toast.success('Valor adicionado à meta');
          setAddFundsDialogOpen(false);
          setSelectedGoal(null);
        },
        onError: () => {
          toast.error('Erro ao adicionar valor');
        },
      }
    );
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Minhas Metas</h1>
            <p className="text-muted-foreground">
              Acompanhe seus objetivos financeiros e sonhos
            </p>
          </div>
          <Button onClick={handleNewGoal}>
            <Plus className="h-4 w-4 mr-2" />
            Nova Meta
          </Button>
        </div>

        {/* Member Filter */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <User className="h-5 w-5 text-muted-foreground" />
              <Select value={selectedMemberId} onValueChange={setSelectedMemberId}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Selecione um membro" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os membros</SelectItem>
                  <SelectItem value="shared">Metas compartilhadas</SelectItem>
                  {members.map(member => (
                    <SelectItem key={member.id} value={member.id}>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-5 w-5">
                          <AvatarImage src={member.avatar_url || undefined} />
                          <AvatarFallback className="text-xs">
                            {member.first_name?.charAt(0) || '?'}
                          </AvatarFallback>
                        </Avatar>
                        {member.first_name || 'Sem nome'}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedMember && (
                <Badge variant="outline">{roleLabels[selectedMember.role || 'member']}</Badge>
              )}
              {selectedMemberId === 'shared' && (
                <Badge variant="secondary">Sem responsável definido</Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* KPIs */}
        {filteredGoals.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KPICard
              title="Total em Metas"
              value={formatCurrency(totalTarget)}
              icon={Target}
              variant="default"
            />
            <KPICard
              title="Já Guardado"
              value={formatCurrency(totalSaved)}
              variant="success"
            />
            <KPICard
              title="Falta Guardar"
              value={formatCurrency(totalRemaining)}
              variant="warning"
            />
          </div>
        )}

        {/* Goals Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : filteredGoals.length === 0 ? (
          <EmptyState
            icon={Target}
            title={selectedMemberId === 'all' ? "Nenhuma meta cadastrada" : "Nenhuma meta encontrada"}
            description={
              selectedMemberId === 'all' 
                ? "Crie sua primeira meta financeira para começar a acompanhar seus sonhos"
                : selectedMemberId === 'shared'
                  ? "Não há metas compartilhadas (sem responsável definido)"
                  : `${selectedMember?.first_name || 'Este membro'} não possui metas cadastradas`
            }
            action={
              <Button onClick={handleNewGoal}>
                <Plus className="h-4 w-4 mr-2" />
                Criar primeira meta
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGoals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                onEdit={handleEditGoal}
                onAddFunds={handleAddFunds}
                onPause={handlePauseGoal}
                onDelete={handleDeleteGoal}
              />
            ))}
          </div>
        )}
      </div>

      {/* Dialogs */}
      <GoalDialog
        open={goalDialogOpen}
        onOpenChange={setGoalDialogOpen}
        goal={selectedGoal}
        onSave={handleSaveGoal}
        isLoading={createGoal.isPending || updateGoal.isPending}
      />

      <AddFundsDialog
        open={addFundsDialogOpen}
        onOpenChange={setAddFundsDialogOpen}
        goal={selectedGoal}
        onSave={handleSaveFunds}
        isLoading={addFunds.isPending}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir meta</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a meta "{selectedGoal?.name}"? 
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
