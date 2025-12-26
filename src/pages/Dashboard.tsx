import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { useTransactions } from '@/hooks/useTransactions';
import { useAllTransactions } from '@/hooks/useAllTransactions';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { usePendingTransactions } from '@/hooks/usePendingTransactions';
import { TrendingUp, TrendingDown, Wallet, Building2, CreditCard, Clock, ArrowRight } from 'lucide-react';
import { MonthPicker } from '@/components/ui/month-picker';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { MonthlyEvolutionChart } from '@/components/charts/MonthlyEvolutionChart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { startOfMonth, endOfMonth, format } from 'date-fns';

export default function Dashboard() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({ 
    month: now.getMonth(), 
    year: now.getFullYear() 
  });

  // Calculate date range from selected month
  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), 'yyyy-MM-dd');
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), 'yyyy-MM-dd');

  const { transactions, summary, isLoading } = useTransactions({ 
    period: 'custom',
    startDate,
    endDate 
  });
  const { transactions: allTransactions } = useAllTransactions();
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const { pendingTransactions, totalPending, pendingCount } = usePendingTransactions();

  // Calculate totals
  const totalBankBalance = accounts.reduce((sum, acc) => sum + Number(acc.balance || 0), 0);
  const totalWalletBalance = wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
  const totalAvailableCredit = cards.reduce((sum, card) => {
    const available = Number(card.credit_limit || 0) - Number(card.current_balance || 0);
    return sum + available;
  }, 0);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Visão geral das finanças</p>
          </div>
          <MonthPicker 
            value={selectedMonth} 
            onChange={setSelectedMonth} 
          />
        </div>

        {/* KPIs - Period Summary */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <KPICard title="Receitas" value={summary.income} icon={TrendingUp} variant="success" />
          <KPICard title="Despesas" value={summary.expense} icon={TrendingDown} variant="destructive" />
          <KPICard title="Saldo" value={summary.balance} icon={Wallet} variant={summary.balance >= 0 ? 'success' : 'destructive'} />
        </div>

        {/* Pending Bills Card */}
        {pendingCount > 0 && (
          <Card className="border-warning/30 bg-warning/5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning/10">
                    <Clock className="h-5 w-5 text-warning" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Contas Pendentes</p>
                    <p className="text-xl font-bold text-warning">R$ {totalPending.toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">{pendingCount} transações</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/transactions?filter=pending">
                    Ver todas
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Account Balances */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <Card className="p-0">
            <CardContent className="p-3 sm:pt-6 sm:px-6">
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3">
                <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-primary/10">
                  <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-[10px] sm:text-sm text-muted-foreground">Bancos</p>
                  <p className="text-sm sm:text-xl font-bold">R$ {totalBankBalance.toFixed(0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="p-0">
            <CardContent className="p-3 sm:pt-6 sm:px-6">
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3">
                <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-success/10">
                  <Wallet className="h-4 w-4 sm:h-5 sm:w-5 text-success" />
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-[10px] sm:text-sm text-muted-foreground">Carteiras</p>
                  <p className="text-sm sm:text-xl font-bold">R$ {totalWalletBalance.toFixed(0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="p-0">
            <CardContent className="p-3 sm:pt-6 sm:px-6">
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3">
                <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-warning/10">
                  <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 text-warning" />
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-[10px] sm:text-sm text-muted-foreground">Limite</p>
                  <p className="text-sm sm:text-xl font-bold">R$ {totalAvailableCredit.toFixed(0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Charts Section */}
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2 px-3 sm:px-6">
              <CardTitle className="text-sm sm:text-base font-medium">Despesas por Categoria</CardTitle>
            </CardHeader>
            <CardContent className="px-2 sm:px-6">
              <CategoryPieChart transactions={transactions} type="expense" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2 px-3 sm:px-6">
              <CardTitle className="text-sm sm:text-base font-medium">Receitas por Categoria</CardTitle>
            </CardHeader>
            <CardContent className="px-2 sm:px-6">
              <CategoryPieChart transactions={transactions} type="income" />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium">Evolução Mensal (últimos 6 meses)</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyEvolutionChart transactions={allTransactions} />
          </CardContent>
        </Card>

        {transactions.length === 0 && !isLoading ? (
          <EmptyState />
        ) : (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">Últimas Transações</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {transactions.slice(0, 5).map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div>
                      <p className="font-medium">{t.description || t.category?.name || 'Transação'}</p>
                      <p className="text-sm text-muted-foreground">{new Date(t.date).toLocaleDateString('pt-BR')}</p>
                    </div>
                    <span className={t.category?.type === 'income' ? 'text-success font-semibold' : 'text-destructive font-semibold'}>
                      {t.category?.type === 'income' ? '+' : '-'} R$ {Number(t.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
