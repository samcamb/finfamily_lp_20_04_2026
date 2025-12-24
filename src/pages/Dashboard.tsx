import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { useTransactions, PeriodFilter } from '@/hooks/useTransactions';
import { TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function Dashboard() {
  const [period, setPeriod] = useState<PeriodFilter>('this-month');
  const { transactions, summary, isLoading } = useTransactions({ period });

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
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <KPICard title="Receitas" value={summary.income} icon={TrendingUp} variant="success" />
          <KPICard title="Despesas" value={summary.expense} icon={TrendingDown} variant="destructive" />
          <KPICard title="Saldo" value={summary.balance} icon={Wallet} variant={summary.balance >= 0 ? 'success' : 'destructive'} />
        </div>

        {transactions.length === 0 && !isLoading ? (
          <EmptyState />
        ) : (
          <div className="rounded-xl border bg-card p-4">
            <h2 className="font-semibold mb-4">Últimas Transações</h2>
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
          </div>
        )}
      </div>
    </AppLayout>
  );
}
