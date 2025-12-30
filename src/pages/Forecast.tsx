import { useState, useMemo } from 'react';
import { 
  TrendingUp, Plus, Trash2, Pencil, MoreHorizontal, 
  ArrowUpCircle, ArrowDownCircle, Calendar, Building2, 
  CreditCard, Wallet, User, Copy, FileText, Clock,
  CalendarRange
} from 'lucide-react';
import { format, addMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { ForecastChart } from '@/components/forecast/ForecastChart';
import { ForecastTable } from '@/components/forecast/ForecastTable';
import { RecurringTransactionDialog } from '@/components/forecast/RecurringTransactionDialog';
import { CopyRecurringDialog } from '@/components/forecast/CopyRecurringDialog';
import { MultiMemberSelect } from '@/components/ui/multi-member-select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useRecurringTransactions,
  RecurringTransaction,
  CreateRecurringData,
  UpdateRecurringData,
} from '@/hooks/useRecurringTransactions';
import { useFinancialGoals, calculateMonthlyEffort } from '@/hooks/useFinancialGoals';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useMembers } from '@/hooks/useMembers';
import { useCreditCardInvoices } from '@/hooks/useCreditCardInvoices';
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
    copyToNextYear,
    generateForecast 
  } = useRecurringTransactions();
  const { goals } = useFinancialGoals();
  const { accounts, wallets, cards } = useAllPaymentMethods();
  const { members } = useMembers();
  
  // Fetch future invoices (next 3 months)
  const { invoices: invoices1 } = useCreditCardInvoices(1);
  const { invoices: invoices2 } = useCreditCardInvoices(2);
  const { invoices: invoices3 } = useCreditCardInvoices(3);
  const futureInvoices = useMemo(() => 
    [...invoices1, ...invoices2, ...invoices3].filter(inv => inv.total > 0),
    [invoices1, invoices2, invoices3]
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<RecurringTransaction | null>(null);
  const [defaultType, setDefaultType] = useState<'income' | 'expense'>('expense');
  
  // Multi-member filter
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  };

  // Filter recurring transactions by multiple members
  const filteredRecurring = useMemo(() => {
    if (selectedMemberIds.length === 0) {
      return recurring;
    }
    return recurring.filter(r => r.created_by && selectedMemberIds.includes(r.created_by));
  }, [recurring, selectedMemberIds]);

  // Filter future transactions by multiple members
  const filteredFutureTransactions = useMemo(() => {
    if (selectedMemberIds.length === 0) {
      return futureTransactions;
    }
    return futureTransactions.filter(t => 
      (t as any).created_by_profile_id && selectedMemberIds.includes((t as any).created_by_profile_id)
    );
  }, [futureTransactions, selectedMemberIds]);

  // Filter future invoices by member
  const filteredFutureInvoices = useMemo(() => {
    if (selectedMemberIds.length === 0) {
      return futureInvoices;
    }
    // Filter transactions inside each invoice by member
    return futureInvoices.map(inv => ({
      ...inv,
      transactions: inv.transactions.filter(t => 
        t.created_by_profile_id && selectedMemberIds.includes(t.created_by_profile_id)
      ),
      total: inv.transactions
        .filter(t => t.created_by_profile_id && selectedMemberIds.includes(t.created_by_profile_id))
        .reduce((sum, t) => sum + t.amount, 0)
    })).filter(inv => inv.total > 0);
  }, [futureInvoices, selectedMemberIds]);

  // Separate pending transactions: installments (parcelas) vs single bills (boletos/carnês)
  const { pendingInstallments, pendingBills } = useMemo(() => {
    const pending = filteredFutureTransactions.filter(t => 
      !(t as any).recurring_transaction_id && 
      (t as any).payment_method_type !== 'credit_card'
    );
    
    return {
      pendingInstallments: pending.filter(t => (t as any).installment_total && (t as any).installment_total > 1),
      pendingBills: pending.filter(t => !(t as any).installment_total || (t as any).installment_total <= 1),
    };
  }, [filteredFutureTransactions]);

  // Calculate initial balance from accounts and wallets (filtered by member if applicable)
  const initialBalance = useMemo(() => {
    if (selectedMemberIds.length === 0) {
      return accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0) +
             wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
    }
    // When filtering by member, only include their wallets
    const memberWallets = wallets.filter(w => w.owner_id && selectedMemberIds.includes(w.owner_id));
    return memberWallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
  }, [accounts, wallets, selectedMemberIds]);

  // Generate forecast data with filtered transactions and invoices
  const forecastData = useMemo(() => {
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
      let invoiceTotal = 0;
      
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

      // Add credit card invoices for this month (due dates)
      filteredFutureInvoices.forEach(inv => {
        if (inv.dueDate >= monthStart && inv.dueDate <= monthEnd) {
          invoiceTotal += inv.total;
          expenses += inv.total;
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
        invoiceTotal,
      });
    }
    
    return forecast;
  }, [filteredRecurring, filteredFutureTransactions, filteredFutureInvoices, initialBalance]);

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
    if (selectedMemberIds.length === 0) {
      return goals.filter(g => g.status === 'active');
    }
    return goals.filter(g => g.status === 'active' && g.created_by && selectedMemberIds.includes(g.created_by));
  }, [goals, selectedMemberIds]);
  
  const totalGoalsEffort = filteredGoals.reduce((sum, g) => {
    return sum + calculateMonthlyEffort(g.current_amount, g.target_amount, g.deadline);
  }, 0);

  // Total pending values
  const totalPendingBills = pendingBills.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalPendingInstallments = pendingInstallments.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalFutureInvoices = filteredFutureInvoices.reduce((sum, inv) => sum + inv.total, 0);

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
            ? `Criado com sucesso! ${result.transactionsCreated} transações geradas.`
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

  const handleCopyToNextYear = (selectedIds: string[], adjustmentPercent: number) => {
    const nextYear = new Date().getFullYear() + 1;
    copyToNextYear.mutate({
      transactionIds: selectedIds,
      targetYear: nextYear,
      adjustmentPercent,
    }, {
      onSuccess: (result) => {
        toast.success(`${result.copiedCount} recorrências copiadas para ${nextYear}! ${result.transactionsCreated} transações geradas.`);
        setCopyDialogOpen(false);
      },
      onError: () => {
        toast.error('Erro ao copiar recorrências');
      },
    });
  };

  const incomeTransactions = filteredRecurring.filter(r => r.type === 'income');
  const expenseTransactions = filteredRecurring.filter(r => r.type === 'expense');
  const nextYear = new Date().getFullYear() + 1;

  // Find member info helper
  const getMemberInfo = (memberId: string | null | undefined) => {
    if (!memberId) return null;
    return members.find(m => m.id === memberId);
  };

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Projeção Financeira</h1>
            <p className="text-sm text-muted-foreground hidden sm:block">
              Visualize seu futuro financeiro com todas as contas e compromissos
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setCopyDialogOpen(true)} disabled={recurring.length === 0}>
              <Copy className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Copiar p/ {nextYear}</span>
            </Button>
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

        {/* Multi-Member Filter */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4 flex-wrap">
              <MultiMemberSelect
                members={members}
                selectedIds={selectedMemberIds}
                onChange={setSelectedMemberIds}
                placeholder="Filtrar por membros"
              />
              {selectedMemberIds.length > 0 && (
                <Badge variant="secondary">
                  {selectedMemberIds.length === members.length 
                    ? 'Todos selecionados' 
                    : `${selectedMemberIds.length} membro(s)`}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
          <KPICard
            title="Receitas Fixas"
            value={formatCurrency(totalMonthlyIncome)}
            icon={ArrowUpCircle}
            variant="success"
          />
          <KPICard
            title="Despesas Fixas"
            value={formatCurrency(totalMonthlyExpenses)}
            icon={ArrowDownCircle}
            variant="destructive"
          />
          <KPICard
            title="Capacidade Mensal"
            value={formatCurrency(monthlySavingsCapacity)}
            variant={monthlySavingsCapacity >= 0 ? 'success' : 'destructive'}
          />
          <KPICard
            title="Esforço p/ Metas"
            value={formatCurrency(totalGoalsEffort)}
            variant={totalGoalsEffort <= monthlySavingsCapacity ? 'default' : 'warning'}
          />
        </div>

        {/* Pending Summary KPIs */}
        {(totalPendingBills > 0 || totalPendingInstallments > 0 || totalFutureInvoices > 0) && (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4">
            <KPICard
              title={`Boletos (${pendingBills.length})`}
              value={formatCurrency(totalPendingBills)}
              icon={FileText}
              variant="warning"
            />
            <KPICard
              title={`Parcelas (${pendingInstallments.length})`}
              value={formatCurrency(totalPendingInstallments)}
              icon={CalendarRange}
              variant="warning"
            />
            <KPICard
              title={`Faturas (${filteredFutureInvoices.length})`}
              value={formatCurrency(totalFutureInvoices)}
              icon={CreditCard}
              variant="warning"
            />
          </div>
        )}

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
                      <strong className="text-success">Suas metas são viáveis!</strong> Capacidade de{' '}
                      {formatCurrency(monthlySavingsCapacity)}/mês, esforço necessário:{' '}
                      {formatCurrency(totalGoalsEffort)}/mês.
                    </p>
                  ) : (
                    <p className="text-sm">
                      <strong className="text-warning">Atenção:</strong> Esforço de{' '}
                      {formatCurrency(totalGoalsEffort)}/mês, capacidade atual:{' '}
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

        {/* Tabs for organized view */}
        <Tabs defaultValue="recurring" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="recurring" className="text-xs sm:text-sm">
              <Clock className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Recorrentes</span>
              <span className="sm:hidden">Recorr.</span>
            </TabsTrigger>
            <TabsTrigger value="bills" className="text-xs sm:text-sm">
              <FileText className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Boletos</span>
              <span className="sm:hidden">Boletos</span>
            </TabsTrigger>
            <TabsTrigger value="installments" className="text-xs sm:text-sm">
              <CalendarRange className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Parcelas</span>
              <span className="sm:hidden">Parc.</span>
            </TabsTrigger>
            <TabsTrigger value="invoices" className="text-xs sm:text-sm">
              <CreditCard className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Faturas</span>
              <span className="sm:hidden">Faturas</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab: Recurring Transactions */}
          <TabsContent value="recurring" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {/* Income */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 sm:px-6">
                  <CardTitle className="text-sm sm:text-lg flex items-center gap-2">
                    <ArrowUpCircle className="h-4 w-4 sm:h-5 sm:w-5 text-success" />
                    Receitas Fixas
                  </CardTitle>
                  <Button size="sm" variant="ghost" onClick={() => handleNewTransaction('income')}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent className="px-3 sm:px-6">
                  {incomeTransactions.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Nenhuma receita fixa cadastrada
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {incomeTransactions.map((t) => {
                        const member = getMemberInfo(t.created_by);
                        return (
                          <div
                            key={t.id}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-lg bg-muted/50",
                              !t.is_active && "opacity-50"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              {member && (
                                <Avatar className="h-6 w-6">
                                  <AvatarImage src={member.avatar_url || undefined} />
                                  <AvatarFallback className="text-xs">
                                    {member.first_name?.charAt(0) || '?'}
                                  </AvatarFallback>
                                </Avatar>
                              )}
                              <div>
                                <p className="font-medium">{t.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {t.frequency === 'monthly' && `Dia ${t.day_of_month}`}
                                  {t.frequency === 'weekly' && 'Semanal'}
                                  {t.frequency === 'yearly' && 'Anual'}
                                </p>
                              </div>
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
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Expenses */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2 px-3 sm:px-6">
                  <CardTitle className="text-sm sm:text-lg flex items-center gap-2">
                    <ArrowDownCircle className="h-4 w-4 sm:h-5 sm:w-5 text-destructive" />
                    Despesas Fixas
                  </CardTitle>
                  <Button size="sm" variant="ghost" onClick={() => handleNewTransaction('expense')}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent className="px-3 sm:px-6">
                  {expenseTransactions.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Nenhuma despesa fixa cadastrada
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {expenseTransactions.map((t) => {
                        const member = getMemberInfo(t.created_by);
                        return (
                          <div
                            key={t.id}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-lg bg-muted/50",
                              !t.is_active && "opacity-50"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              {member && (
                                <Avatar className="h-6 w-6">
                                  <AvatarImage src={member.avatar_url || undefined} />
                                  <AvatarFallback className="text-xs">
                                    {member.first_name?.charAt(0) || '?'}
                                  </AvatarFallback>
                                </Avatar>
                              )}
                              <div>
                                <p className="font-medium">{t.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {t.frequency === 'monthly' && `Dia ${t.day_of_month}`}
                                  {t.frequency === 'weekly' && 'Semanal'}
                                  {t.frequency === 'yearly' && 'Anual'}
                                </p>
                              </div>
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
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Tab: Bills (Boletos/Carnês) */}
          <TabsContent value="bills" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-warning" />
                  Boletos e Carnês a Pagar
                </CardTitle>
                <CardDescription>
                  Contas pontuais futuras (não parceladas e não-cartão)
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pendingBills.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nenhum boleto ou carnê pendente
                  </p>
                ) : (
                  <div className="space-y-2">
                    {pendingBills.map((t) => {
                      const member = getMemberInfo((t as any).created_by_profile_id);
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
                            {member && (
                              <Avatar className="h-6 w-6">
                                <AvatarImage src={member.avatar_url || undefined} />
                                <AvatarFallback className="text-xs">
                                  {member.first_name?.charAt(0) || '?'}
                                </AvatarFallback>
                              </Avatar>
                            )}
                            <div>
                              <p className="font-medium">{t.description || 'Sem descrição'}</p>
                              <p className="text-xs text-muted-foreground">
                                {t.category?.name || 'Sem categoria'}
                              </p>
                            </div>
                          </div>
                          <span className="font-medium text-destructive">
                            {formatCurrency(Number(t.amount))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Installments (Parcelas não-cartão) */}
          <TabsContent value="installments" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarRange className="h-5 w-5 text-warning" />
                  Parcelas (não-cartão)
                </CardTitle>
                <CardDescription>
                  Compras parceladas pagas via boleto, débito ou transferência
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pendingInstallments.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nenhuma parcela pendente
                  </p>
                ) : (
                  <div className="space-y-2">
                    {pendingInstallments.map((t) => {
                      const member = getMemberInfo((t as any).created_by_profile_id);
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
                            {member && (
                              <Avatar className="h-6 w-6">
                                <AvatarImage src={member.avatar_url || undefined} />
                                <AvatarFallback className="text-xs">
                                  {member.first_name?.charAt(0) || '?'}
                                </AvatarFallback>
                              </Avatar>
                            )}
                            <div>
                              <p className="font-medium">{t.description || 'Sem descrição'}</p>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {(t as any).installment_number}/{(t as any).installment_total}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {t.category?.name || 'Sem categoria'}
                                </span>
                              </div>
                            </div>
                          </div>
                          <span className="font-medium text-destructive">
                            {formatCurrency(Number(t.amount))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Future Invoices */}
          <TabsContent value="invoices" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-warning" />
                  Faturas de Cartão Futuras
                </CardTitle>
                <CardDescription>
                  Próximos 3 meses de faturas de cartão de crédito
                </CardDescription>
              </CardHeader>
              <CardContent>
                {filteredFutureInvoices.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nenhuma fatura futura encontrada
                  </p>
                ) : (
                  <div className="space-y-4">
                    {filteredFutureInvoices.map((inv) => (
                      <div
                        key={`${inv.cardId}-${inv.period.label}`}
                        className="p-4 rounded-lg border bg-card"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{inv.cardName}</span>
                            <Badge variant="outline" className="capitalize">
                              {inv.period.label}
                            </Badge>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-destructive">{formatCurrency(inv.total)}</p>
                            <p className="text-xs text-muted-foreground">
                              Vence {format(inv.dueDate, "dd/MM", { locale: ptBR })}
                            </p>
                          </div>
                        </div>
                        {inv.transactions.length > 0 && (
                          <div className="text-xs text-muted-foreground">
                            {inv.transactions.length} transação(ões)
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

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

      <CopyRecurringDialog
        open={copyDialogOpen}
        onOpenChange={setCopyDialogOpen}
        transactions={recurring}
        targetYear={nextYear}
        onConfirm={handleCopyToNextYear}
        isLoading={copyToNextYear.isPending}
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
