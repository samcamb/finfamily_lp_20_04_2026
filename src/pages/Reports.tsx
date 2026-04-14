import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MonthPicker } from '@/components/ui/month-picker';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { MonthlyEvolutionChart } from '@/components/charts/MonthlyEvolutionChart';
import { useTransactions } from '@/hooks/useTransactions';
import { useAllTransactions } from '@/hooks/useAllTransactions';
import { startOfMonth, endOfMonth, format } from 'date-fns';
import { TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { KPICard } from '@/components/ui/kpi-card';

export default function Reports() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({
    month: now.getMonth(),
    year: now.getFullYear(),
  });

  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");

  const { transactions, summary } = useTransactions({ period: "custom", startDate, endDate });
  const { transactions: allTransactions } = useAllTransactions();

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Relatórios</h1>
            <p className="text-muted-foreground">Análise detalhada das suas finanças</p>
          </div>
          <MonthPicker value={selectedMonth} onChange={setSelectedMonth} />
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <KPICard title="Receitas" value={summary.income} icon={TrendingUp} variant="success" />
          <KPICard title="Despesas" value={summary.expense} icon={TrendingDown} variant="destructive" />
          <KPICard title="Saldo" value={summary.balance} icon={Wallet} variant={summary.balance >= 0 ? "success" : "destructive"} />
        </div>

        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm sm:text-base font-medium">Despesas por Categoria</CardTitle>
            </CardHeader>
            <CardContent>
              <CategoryPieChart transactions={transactions} type="expense" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm sm:text-base font-medium">Receitas por Categoria</CardTitle>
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
      </div>
    </AppLayout>
  );
}
