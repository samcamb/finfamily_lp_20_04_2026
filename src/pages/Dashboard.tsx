import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { useTransactions, PeriodFilter } from '@/hooks/useTransactions';
import { useAllTransactions } from '@/hooks/useAllTransactions';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { usePendingTransactions } from '@/hooks/usePendingTransactions';
import { TrendingUp, TrendingDown, Wallet, Building2, CreditCard, Clock, ArrowRight } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { MonthlyEvolutionChart } from '@/components/charts/MonthlyEvolutionChart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function Dashboard() {
  const [period, setPeriod] = useState<PeriodFilter>('this-month');
  const { transactions, summary, isLoading } = useTransactions({ period });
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
          <Select value={period} onValueChange={(v) => setPeriod(v as PeriodFilter)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="this-month">Este Mês</SelectItem>
              <SelectItem value="last-month">Mês Passado</SelectItem>
              <SelectItem value="year">Este Ano</SelectItem>
              <SelectItem value="next-month">Próximo Mês</SelectItem>
              <SelectItem value="next-3-months">Próximos 3 Meses</SelectItem>
              <SelectItem value="next-year">Próximo Ano</SelectItem>
              <SelectItem value="all">Todas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* KPIs - Period Summary */}
        <div className="grid gap-4 md:grid-cols-3">
          <KPICard title="Receitas" value={summary.income} icon={TrendingUp} variant="success" />
          <KPICard title="Despesas" value={summary.expense} icon={TrendingDown} variant="destructive" />
          <KPICard title="Saldo do Período" value={summary.balance} icon={Wallet} variant={summary.balance >= 0 ? 'success' : 'destructive'} />
        </div>

        {/* Pending Bills Card */}
        {pendingCount > 0 && (
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/10">
                    <Clock className="h-5 w-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Contas Pendentes</p>
                    <p className="text-xl font-bold text-amber-600">R$ {totalPending.toFixed(2)}</p>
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
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <Building2 className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Contas Bancárias</p>
                  <p className="text-xl font-bold">R$ {totalBankBalance.toFixed(2)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-success/10">
                  <Wallet className="h-5 w-5 text-success" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Carteiras</p>
                  <p className="text-xl font-bold">R$ {totalWalletBalance.toFixed(2)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/10">
                  <CreditCard className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Limite Disponível</p>
                  <p className="text-xl font-bold">R$ {totalAvailableCredit.toFixed(2)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Charts Section */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">Despesas por Categoria</CardTitle>
            </CardHeader>
            <CardContent>
              <CategoryPieChart transactions={transactions} type="expense" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">Receitas por Categoria</CardTitle>
            </CardHeader>
            <CardContent>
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