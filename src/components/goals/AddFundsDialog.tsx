import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FinancialGoal } from '@/hooks/useFinancialGoals';
import { CheckCircle2 } from 'lucide-react';

interface AddFundsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: FinancialGoal | null;
  onSave: (goalId: string, amount: number) => void;
  isLoading?: boolean;
}

export function AddFundsDialog({ open, onOpenChange, goal, onSave, isLoading }: AddFundsDialogProps) {
  const [amount, setAmount] = useState('');

  useEffect(() => {
    if (open) {
      setAmount('');
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal) return;
    
    const numericAmount = parseFloat(amount.replace(/[^\d.,]/g, '').replace(',', '.'));
    if (numericAmount > 0) {
      onSave(goal.id, numericAmount);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const numericAmount = parseFloat(amount.replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
  const newTotal = (goal?.current_amount || 0) + numericAmount;
  const willComplete = goal && newTotal >= goal.target_amount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{goal?.icon}</span>
            Guardar Dinheiro
          </DialogTitle>
          <DialogDescription>
            Adicione um valor para a meta "{goal?.name}"
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="amount">Quanto você guardou?</Label>
            <Input
              id="amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="R$ 500,00"
              autoFocus
              required
            />
          </div>

          <div className="p-4 rounded-lg bg-muted/50 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Saldo atual:</span>
              <span className="font-medium">{formatCurrency(goal?.current_amount || 0)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Após guardar:</span>
              <span className="font-medium text-success">{formatCurrency(newTotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Meta:</span>
              <span className="font-medium">{formatCurrency(goal?.target_amount || 0)}</span>
            </div>
          </div>

          {willComplete && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-success/10 text-success">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-medium">
                Parabéns! Você vai completar esta meta! 🎉
              </span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={isLoading || numericAmount <= 0}>
              {isLoading ? 'Salvando...' : 'Guardar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
