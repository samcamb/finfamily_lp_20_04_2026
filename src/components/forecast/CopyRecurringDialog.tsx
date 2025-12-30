import { useState, useMemo } from 'react';
import { Copy, ArrowRight, Percent } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { RecurringTransaction } from '@/hooks/useRecurringTransactions';
import { cn } from '@/lib/utils';

interface CopyRecurringDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transactions: RecurringTransaction[];
  targetYear: number;
  onConfirm: (selectedIds: string[], adjustmentPercent: number) => void;
  isLoading?: boolean;
}

export function CopyRecurringDialog({
  open,
  onOpenChange,
  transactions,
  targetYear,
  onConfirm,
  isLoading,
}: CopyRecurringDialogProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [adjustmentPercent, setAdjustmentPercent] = useState<number>(0);

  // Initialize with all active transactions selected
  useMemo(() => {
    if (open) {
      setSelectedIds(transactions.filter(t => t.is_active).map(t => t.id));
      setAdjustmentPercent(0);
    }
  }, [open, transactions]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  const handleToggle = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === transactions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(transactions.map(t => t.id));
    }
  };

  const incomeTransactions = transactions.filter(t => t.type === 'income');
  const expenseTransactions = transactions.filter(t => t.type === 'expense');

  const selectedTransactions = transactions.filter(t => selectedIds.includes(t.id));
  const totalIncome = selectedTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount * (1 + adjustmentPercent / 100), 0);
  const totalExpenses = selectedTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount * (1 + adjustmentPercent / 100), 0);

  const handleConfirm = () => {
    onConfirm(selectedIds, adjustmentPercent);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Copy className="h-5 w-5" />
            Copiar Recorrências para {targetYear}
          </DialogTitle>
          <DialogDescription>
            Selecione as transações recorrentes que deseja copiar e ajuste o valor se necessário.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Adjustment */}
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Percent className="h-5 w-5 text-muted-foreground" />
            <div className="flex-1">
              <Label htmlFor="adjustment">Ajuste de valores (%)</Label>
              <p className="text-xs text-muted-foreground">
                Aplique reajuste de inflação ou outros
              </p>
            </div>
            <Input
              id="adjustment"
              type="number"
              value={adjustmentPercent}
              onChange={(e) => setAdjustmentPercent(Number(e.target.value))}
              className="w-20 text-right"
              step={0.5}
            />
          </div>

          {/* Select All */}
          <div className="flex items-center justify-between">
            <button
              onClick={handleSelectAll}
              className="flex items-center gap-2 text-sm hover:text-primary"
            >
              <Checkbox checked={selectedIds.length === transactions.length} />
              <span>Selecionar todas</span>
            </button>
            <Badge variant="outline">
              {selectedIds.length} de {transactions.length}
            </Badge>
          </div>

          {/* Transactions List */}
          <ScrollArea className="h-[250px] pr-4">
            <div className="space-y-4">
              {/* Income */}
              {incomeTransactions.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-success mb-2">Receitas</h4>
                  <div className="space-y-1">
                    {incomeTransactions.map((t) => {
                      const isSelected = selectedIds.includes(t.id);
                      const newAmount = t.amount * (1 + adjustmentPercent / 100);
                      return (
                        <button
                          key={t.id}
                          onClick={() => handleToggle(t.id)}
                          className={cn(
                            'flex items-center gap-2 w-full p-2 rounded-md text-sm transition-colors',
                            isSelected ? 'bg-success/10' : 'hover:bg-muted',
                            !t.is_active && 'opacity-50'
                          )}
                        >
                          <Checkbox checked={isSelected} className="pointer-events-none" />
                          <span className="flex-1 text-left truncate">{t.name}</span>
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-muted-foreground">
                              {formatCurrency(t.amount)}
                            </span>
                            {adjustmentPercent !== 0 && (
                              <>
                                <ArrowRight className="h-3 w-3" />
                                <span className="text-success font-medium">
                                  {formatCurrency(newAmount)}
                                </span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Expenses */}
              {expenseTransactions.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-destructive mb-2">Despesas</h4>
                  <div className="space-y-1">
                    {expenseTransactions.map((t) => {
                      const isSelected = selectedIds.includes(t.id);
                      const newAmount = t.amount * (1 + adjustmentPercent / 100);
                      return (
                        <button
                          key={t.id}
                          onClick={() => handleToggle(t.id)}
                          className={cn(
                            'flex items-center gap-2 w-full p-2 rounded-md text-sm transition-colors',
                            isSelected ? 'bg-destructive/10' : 'hover:bg-muted',
                            !t.is_active && 'opacity-50'
                          )}
                        >
                          <Checkbox checked={isSelected} className="pointer-events-none" />
                          <span className="flex-1 text-left truncate">{t.name}</span>
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-muted-foreground">
                              {formatCurrency(t.amount)}
                            </span>
                            {adjustmentPercent !== 0 && (
                              <>
                                <ArrowRight className="h-3 w-3" />
                                <span className="text-destructive font-medium">
                                  {formatCurrency(newAmount)}
                                </span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Summary */}
          <div className="flex justify-between text-sm pt-2 border-t">
            <div>
              <span className="text-muted-foreground">Receitas: </span>
              <span className="text-success font-medium">{formatCurrency(totalIncome)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Despesas: </span>
              <span className="text-destructive font-medium">{formatCurrency(totalExpenses)}</span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={selectedIds.length === 0 || isLoading}
          >
            {isLoading ? 'Copiando...' : `Copiar ${selectedIds.length} itens`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
