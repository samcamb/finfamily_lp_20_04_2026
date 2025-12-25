import { useState } from 'react';
import { Target, Plus } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { GoalCard } from '@/components/goals/GoalCard';
import { GoalDialog } from '@/components/goals/GoalDialog';
import { AddFundsDialog } from '@/components/goals/AddFundsDialog';
import { 
  useFinancialGoals, 
  FinancialGoal, 
  CreateGoalData, 
  UpdateGoalData 
} from '@/hooks/useFinancialGoals';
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

export default function Goals() {
  const { goals, isLoading, createGoal, updateGoal, addFunds, deleteGoal } = useFinancialGoals();
  
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [addFundsDialogOpen, setAddFundsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<FinancialGoal | null>(null);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  // KPI calculations
  const activeGoals = goals.filter(g => g.status === 'active');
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

        {/* KPIs */}
        {goals.length > 0 && (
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
        ) : goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="Nenhuma meta cadastrada"
            description="Crie sua primeira meta financeira para começar a acompanhar seus sonhos"
            action={
              <Button onClick={handleNewGoal}>
                <Plus className="h-4 w-4 mr-2" />
                Criar primeira meta
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {goals.map((goal) => (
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
