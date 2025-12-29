import { useState, useMemo } from 'react';
import { TrendingUp, Plus, Trash2, Pencil, MoreHorizontal, ArrowUpCircle, ArrowDownCircle, Calendar, Building2, CreditCard, Wallet, User } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { ForecastChart } from '@/components/forecast/ForecastChart';
import { ForecastTable } from '@/components/forecast/ForecastTable';
import { RecurringTransactionDialog } from '@/components/forecast/RecurringTransactionDialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  useRecurringTransactions,
  RecurringTransaction,
  CreateRecurringData,
  UpdateRecurringData,
} from '@/hooks/useRecurringTransactions';
import { useFinancialGoals, calculateMonthlyEffort } from '@/hooks/useFinancialGoals';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useMembers } from '@/hooks/useMembers';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { cn } from '@/lib/utils';

const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  parent: 'Responsável',
  member: 'Membro',
  child: 'Filho(a)',
};

export default function Forecast() {
  const { 
    recurring, 
    futureTransactions,
    isLoading, 
    createRecurring, 
    updateRecurring, 
    deleteRecurring,
    generateForecast 
  } = useRecurringTransactions();
  const { goals } = useFinancialGoals();
  const { accounts, wallets } = useAllPaymentMethods();
  const { members } = useMembers();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<RecurringTransaction | null>(null);
  const [defaultType, setDefaultType] = useState<'income' | 'expense'>('expense');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');

  const selectedMember = members.find(m => m.id === selectedMemberId);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  // Filter recurring transactions by member
  const filteredRecurring = useMemo(() => {
    if (selectedMemberId === 'all') {
      return recurring;
    }
    return recurring.filter(r => r.created_by === selectedMemberId);
  }, [recurring, selectedMemberId]);

  // Filter future transactions by member
  const filteredFutureTransactions = useMemo(() => {
    if (selectedMemberId === 'all') {
      return futureTransactions;
    }
    return futureTransactions.filter(t => (t as any).created_by_profile_id === selectedMemberId);
  }, [futureTransactions, selectedMemberId]);

  // Calculate initial balance from accounts and wallets (filtered by member if applicable)
  const initialBalance = useMemo(() => {
    if (selectedMemberId === 'all') {
      return accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0) +
             wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
    }
    // When filtering by member, only include their wallets
    const memberWallets = wallets.filter(w => w.owner_id === selectedMemberId);
    return memberWallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
  }, [accounts, wallets, selectedMemberId]);

  // Generate forecast data with filtered transactions
  const forecastData = useMemo(() => {
    // Custom forecast generation using filtered data
    const activeTransactions = filteredRecurring.filter(t => t.is_active);
    const forecast: any[] = [];
    let accumulated = initialBalance;
    
    for (let i = 0; i < 12; i++) {
      const targetDate = new Date();
      targetDate.setMonth(targetDate.getMonth() + i);
      const monthKey = format(targetDate, 'yyyy-MM');
      const monthLabel = format(targetDate, 'MMM/yy');
      
      let income = 0;
      let expenses = 0;
      
      activeTransactions.forEach(t => {
        let occurrences = 0;
        switch (t.frequency) {
          case 'monthly':
            occurrences = 1;
            break;
          case 'weekly':
            occurrences = 4;
            break;
          case 'yearly':
            if (targetDate.getMonth() === new Date(t.start_date).getMonth()) {
              occurrences = 1;
            }
            break;
        }
        const amount = t.amount * occurrences;
        if (t.type === 'income') {
          income += amount;
        } else {
          expenses += amount;
        }
      });

      // Add future transactions for this month
      const monthStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
      const monthEnd = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0);
      
      filteredFutureTransactions.forEach(t => {
        const transactionDate = new Date(t.date);
        if (transactionDate >= monthStart && transactionDate <= monthEnd) {
          const amount = Number(t.amount);
          if (t.category?.type === 'income') {
            income += amount;
          } else {
            expenses += amount;
          }
        }
      });
      
      const balance = income - expenses;
      accumulated += balance;
      
      forecast.push({
        month: monthKey,
        monthLabel,
        income,
        expenses,
        balance,
        accumulated,
      });
    }
    
    return forecast;
  }, [filteredRecurring, filteredFutureTransactions, initialBalance]);

  // Calculate totals from filtered data
  const activeRecurring = filteredRecurring.filter(r => r.is_active);
  const totalMonthlyIncome = activeRecurring
    .filter(r => r.type === 'income' && r.frequency === 'monthly')
    .reduce((sum, r) => sum + r.amount, 0);
  const totalMonthlyExpenses = activeRecurring
    .filter(r => r.type === 'expense' && r.frequency === 'monthly')
    .reduce((sum, r) => sum + r.amount, 0);
  const monthlySavingsCapacity = totalMonthlyIncome - totalMonthlyExpenses;

  // Calculate total monthly effort needed for active goals (filtered by member)
  const filteredGoals = useMemo(() => {
    if (selectedMemberId === 'all') {
      return goals.filter(g => g.status === 'active');
    }
    return goals.filter(g => g.status === 'active' && g.created_by === selectedMemberId);
  }, [goals, selectedMemberId]);
  
  const totalGoalsEffort = filteredGoals.reduce((sum, g) => {
    return sum + calculateMonthlyEffort(g.current_amount, g.target_amount, g.deadline);
  }, 0);

  const handleNewTransaction = (type: 'income' | 'expense') => {
    setSelectedTransaction(null);
    setDefaultType(type);
    setDialogOpen(true);
  };

  const handleEditTransaction = (transaction: RecurringTransaction) => {
    setSelectedTransaction(transaction);
    setDefaultType(transaction.type);
    setDialogOpen(true);
  };

  const handleDeleteTransaction = (transaction: RecurringTransaction) => {
    setSelectedTransaction(transaction);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (selectedTransaction) {
      deleteRecurring.mutate(selectedTransaction.id, {
        onSuccess: () => {
          toast.success('Transação excluída');
          setDeleteDialogOpen(false);
          setSelectedTransaction(null);
        },
        onError: () => {
          toast.error('Erro ao excluir');
        },
      });
    }
  };

  const handleSave = (data: CreateRecurringData | UpdateRecurringData, generateTransactions?: boolean, updateFutureTransactions?: boolean) => {
    if ('id' in data) {
      updateRecurring.mutate({ ...data, updateFutureTransactions: updateFutureTransactions ?? true }, {
        onSuccess: () => {
          toast.success('Atualizado com sucesso');
          setDialogOpen(false);
          setSelectedTransaction(null);
        },
        onError: () => {
          toast.error('Erro ao atualizar');
        },
      });
    } else {
      createRecurring.mutate({ data, generateTransactions: generateTransactions ?? true }, {
        onSuccess: (result) => {
          const msg = result.transactionsCreated 
            ? `Criado com sucesso! ${result.transactionsCreated} transações geradas até dezembro.`
            : 'Criado com sucesso';
          toast.success(msg);
          setDialogOpen(false);
        },
        onError: () => {
          toast.error('Erro ao criar');
        },
      });
    }
  };

  const incomeTransactions = filteredRecurring.filter(r => r.type === 'income');
  const expenseTransactions = filteredRecurring.filter(r => r.type === 'expense');

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Projeção Financeira</h1>
            <p className="text-sm text-muted-foreground hidden sm:block">
              Visualize seu futuro financeiro com base nas receitas e despesas recorrentes
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={() => handleNewTransaction('income')}>
              <ArrowUpCircle className="h-4 w-4 sm:mr-2 text-success" />
              <span className="hidden sm:inline">Receita</span>
            </Button>
            <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={() => handleNewTransaction('expense')}>
              <ArrowDownCircle className="h-4 w-4 sm:mr-2 text-destructive" />
              <span className="hidden sm:inline">Despesa</span>
            </Button>
          </div>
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
            </div>
          </CardContent>
        </Card>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
          <KPICard
            title="Receitas"
            value={formatCurrency(totalMonthlyIncome)}
            icon={ArrowUpCircle}
            variant="success"
          />
          <KPICard
            title="Despesas"
            value={formatCurrency(totalMonthlyExpenses)}
            icon={ArrowDownCircle}
            variant="destructive"
          />
          <KPICard
            title="Poupança"
            value={formatCurrency(monthlySavingsCapacity)}
            variant={monthlySavingsCapacity >= 0 ? 'success' : 'destructive'}
          />
          <KPICard
            title="Metas"
            value={formatCurrency(totalGoalsEffort)}
            variant={totalGoalsEffort <= monthlySavingsCapacity ? 'default' : 'warning'}
          />
        </div>

        {/* Goals Feasibility Alert */}
        {filteredGoals.length > 0 && (
          <Card className={cn(
            "border-2",
            totalGoalsEffort <= monthlySavingsCapacity 
              ? "border-success/30 bg-success/5" 
              : "border-warning/30 bg-warning/5"
          )}>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <TrendingUp className={cn(
                  "h-5 w-5",
                  totalGoalsEffort <= monthlySavingsCapacity ? "text-success" : "text-warning"
                )} />
                <div>
                  {totalGoalsEffort <= monthlySavingsCapacity ? (
                    <p className="text-sm">
                      <strong className="text-success">Suas metas são viáveis!</strong> Você tem capacidade de guardar{' '}
                      {formatCurrency(monthlySavingsCapacity)} por mês e precisa de{' '}
                      {formatCurrency(totalGoalsEffort)} para suas metas.
                    </p>
                  ) : (
                    <p className="text-sm">
                      <strong className="text-warning">Atenção:</strong> Você precisa de{' '}
                      {formatCurrency(totalGoalsEffort)} por mês para suas metas, mas sua capacidade atual é de{' '}
                      {formatCurrency(monthlySavingsCapacity)}. Faltam{' '}
                      {formatCurrency(totalGoalsEffort - monthlySavingsCapacity)}.
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Chart */}
        {(recurring.length > 0 || futureTransactions.length > 0) && <ForecastChart data={forecastData} />}

        {/* Recurring Transactions Lists */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Income */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 sm:px-6">
              <CardTitle className="text-sm sm:text-lg flex items-center gap-2">
                <ArrowUpCircle className="h-4 w-4 sm:h-5 sm:w-5 text-success" />
                <span className="hidden sm:inline">Receitas Recorrentes</span>
                <span className="sm:hidden">Receitas</span>
              </CardTitle>
              <Button size="sm" variant="ghost" onClick={() => handleNewTransaction('income')}>
                <Plus className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              {incomeTransactions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhuma receita cadastrada
                </p>
              ) : (
                <div className="space-y-2">
                  {incomeTransactions.map((t) => (
                    <div
                      key={t.id}
                      className={cn(
                        "flex items-center justify-between p-3 rounded-lg bg-muted/50",
                        !t.is_active && "opacity-50"
                      )}
                    >
                      <div>
                        <p className="font-medium">{t.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.frequency === 'monthly' && `Dia ${t.day_of_month} de cada mês`}
                          {t.frequency === 'weekly' && 'Semanalmente'}
                          {t.frequency === 'yearly' && 'Anualmente'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-success">
                          {formatCurrency(t.amount)}
                        </span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEditTransaction(t)}>
                              <Pencil className="h-4 w-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDeleteTransaction(t)}
                              className="text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Expenses */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 sm:px-6">
              <CardTitle className="text-sm sm:text-lg flex items-center gap-2">
                <ArrowDownCircle className="h-4 w-4 sm:h-5 sm:w-5 text-destructive" />
                <span className="hidden sm:inline">Despesas Recorrentes</span>
                <span className="sm:hidden">Despesas</span>
              </CardTitle>
              <Button size="sm" variant="ghost" onClick={() => handleNewTransaction('expense')}>
                <Plus className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              {expenseTransactions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhuma despesa cadastrada
                </p>
              ) : (
                <div className="space-y-2">
                  {expenseTransactions.map((t) => (
                    <div
                      key={t.id}
                      className={cn(
                        "flex items-center justify-between p-3 rounded-lg bg-muted/50",
                        !t.is_active && "opacity-50"
                      )}
                    >
                      <div>
                        <p className="font-medium">{t.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.frequency === 'monthly' && `Dia ${t.day_of_month} de cada mês`}
                          {t.frequency === 'weekly' && 'Semanalmente'}
                          {t.frequency === 'yearly' && 'Anualmente'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-destructive">
                          {formatCurrency(t.amount)}
                        </span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEditTransaction(t)}>
                              <Pencil className="h-4 w-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDeleteTransaction(t)}
                              className="text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Future Single Transactions */}
        {futureTransactions.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Transações Futuras Pontuais
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {futureTransactions.map((t) => {
                  const isIncome = t.category?.type === 'income';
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-center min-w-[50px]">
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(t.date), "MMM", { locale: ptBR }).toUpperCase()}
                          </p>
                          <p className="text-lg font-bold">
                            {format(new Date(t.date), "dd")}
                          </p>
                        </div>
                        <div>
                          <p className="font-medium">{t.description || 'Sem descrição'}</p>
                          <p className="text-xs text-muted-foreground">
                            {t.category?.name || 'Sem categoria'}
                          </p>
                        </div>
                      </div>
                      <span className={cn(
                        "font-medium",
                        isIncome ? "text-success" : "text-destructive"
                      )}>
                        {isIncome ? '+' : '-'} {formatCurrency(Number(t.amount))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Forecast Table */}
        {(recurring.length > 0 || futureTransactions.length > 0) && <ForecastTable data={forecastData} />}

        {/* Empty State */}
        {recurring.length === 0 && futureTransactions.length === 0 && !isLoading && (
          <EmptyState
            icon={TrendingUp}
            title="Configure suas receitas e despesas"
            description="Adicione suas receitas e despesas recorrentes para visualizar sua projeção financeira"
            action={
              <div className="flex gap-2">
                <Button onClick={() => handleNewTransaction('income')}>
                  <ArrowUpCircle className="h-4 w-4 mr-2" />
                  Adicionar Receita
                </Button>
                <Button variant="outline" onClick={() => handleNewTransaction('expense')}>
                  <ArrowDownCircle className="h-4 w-4 mr-2" />
                  Adicionar Despesa
                </Button>
              </div>
            }
          />
        )}
      </div>

      {/* Dialogs */}
      <RecurringTransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        transaction={selectedTransaction}
        onSave={handleSave}
        isLoading={createRecurring.isPending || updateRecurring.isPending}
        defaultType={defaultType}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir transação recorrente</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{selectedTransaction?.name}"? 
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
