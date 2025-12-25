import { useState } from 'react';
import { MoreHorizontal, Plus, Pause, Play, Trash2, Pencil, Calendar, TrendingUp, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  FinancialGoal,
  calculateProgress,
  calculateMonthsRemaining,
  calculateMonthlyEffort,
} from '@/hooks/useFinancialGoals';
import { cn } from '@/lib/utils';

interface GoalCardProps {
  goal: FinancialGoal;
  onEdit: (goal: FinancialGoal) => void;
  onAddFunds: (goal: FinancialGoal) => void;
  onPause: (goal: FinancialGoal) => void;
  onDelete: (goal: FinancialGoal) => void;
}

const statusConfig = {
  active: { label: 'Ativa', variant: 'default' as const, className: 'bg-success/10 text-success border-success/20' },
  completed: { label: 'Concluída', variant: 'secondary' as const, className: 'bg-primary/10 text-primary border-primary/20' },
  paused: { label: 'Pausada', variant: 'outline' as const, className: 'bg-warning/10 text-warning border-warning/20' },
};

export function GoalCard({ goal, onEdit, onAddFunds, onPause, onDelete }: GoalCardProps) {
  const progress = calculateProgress(goal.current_amount, goal.target_amount);
  const monthsRemaining = calculateMonthsRemaining(goal.deadline);
  const monthlyEffort = calculateMonthlyEffort(goal.current_amount, goal.target_amount, goal.deadline);
  const status = statusConfig[goal.status];

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  return (
    <Card className="overflow-hidden transition-all hover:shadow-lg">
      {/* Color accent bar */}
      <div 
        className="h-1.5 w-full" 
        style={{ backgroundColor: goal.color }}
      />
      
      <CardContent className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div 
              className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
              style={{ backgroundColor: `${goal.color}20` }}
            >
              {goal.icon}
            </div>
            <div>
              <h3 className="font-semibold text-foreground">{goal.name}</h3>
              <Badge variant="outline" className={cn("text-xs mt-1", status.className)}>
                {status.label}
              </Badge>
            </div>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(goal)}>
                <Pencil className="h-4 w-4 mr-2" />
                Editar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onPause(goal)}>
                {goal.status === 'paused' ? (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    Retomar
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4 mr-2" />
                    Pausar
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => onDelete(goal)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Progress Section */}
        <div className="space-y-2 mb-4">
          <div className="flex justify-between items-baseline">
            <span className="text-sm text-muted-foreground">Progresso</span>
            <span className="text-sm font-medium">{progress.toFixed(1)}%</span>
          </div>
          <Progress 
            value={progress} 
            className="h-2.5"
            style={{ 
              '--progress-color': goal.color 
            } as React.CSSProperties}
          />
          <div className="flex justify-between text-sm">
            <span className="font-medium text-foreground">
              {formatCurrency(goal.current_amount)}
            </span>
            <span className="text-muted-foreground">
              de {formatCurrency(goal.target_amount)}
            </span>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {goal.deadline && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/50">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div className="text-xs">
                <p className="text-muted-foreground">Prazo</p>
                <p className="font-medium">
                  {monthsRemaining > 0 
                    ? `${monthsRemaining} ${monthsRemaining === 1 ? 'mês' : 'meses'}`
                    : 'Vencido'
                  }
                </p>
              </div>
            </div>
          )}
          
          {goal.status === 'active' && goal.deadline && monthsRemaining > 0 && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/50">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <div className="text-xs">
                <p className="text-muted-foreground">Esforço/mês</p>
                <p className="font-medium">{formatCurrency(monthlyEffort)}</p>
              </div>
            </div>
          )}
        </div>

        {/* Action Button */}
        {goal.status === 'active' && (
          <Button 
            onClick={() => onAddFunds(goal)} 
            className="w-full"
            variant="outline"
          >
            <Plus className="h-4 w-4 mr-2" />
            Guardar Dinheiro
          </Button>
        )}

        {goal.status === 'completed' && (
          <div className="flex items-center justify-center gap-2 p-3 rounded-lg bg-success/10 text-success">
            <Sparkles className="h-4 w-4" />
            <span className="text-sm font-medium">Meta Alcançada! 🎉</span>
          </div>
        )}

        {/* Future Feature Flag */}
        <div className="mt-4 pt-3 border-t border-border/50">
          <div className="flex items-center gap-2 opacity-50">
            <Badge variant="outline" className="text-xs">Em breve</Badge>
            <span className="text-xs text-muted-foreground">Lançar investimentos realizados</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
