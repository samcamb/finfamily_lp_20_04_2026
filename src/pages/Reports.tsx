import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MonthPicker } from '@/components/ui/month-picker';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { MonthlyEvolutionChart } from '@/components/charts/MonthlyEvolutionChart';
import { TransactionFilters } from '@/components/transactions/TransactionFilters';
import { useTransactions } from '@/hooks/useTransactions';
import { useAllTransactions } from '@/hooks/useAllTransactions';
import { useMembers } from '@/hooks/useMembers';
import { useCategories } from '@/hooks/useCategories';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { startOfMonth, endOfMonth, format } from 'date-fns';
import { TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { KPICard } from '@/components/ui/kpi-card';

export default function Reports() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({
    month: now.getMonth(),
    year: now.getFullYear(),
  });

  // Filters state
  const [memberId, setMemberId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");

  const { transactions, summary } = useTransactions({
    period: "custom",
    startDate,
    endDate,
    memberId: memberId || undefined,
    categoryId: categoryId || undefined,
  });
  const { transactions: allTransactions } = useAllTransactions();

  const { members } = useMembers();
  const { categories } = useCategories();
  const { accounts, cards, wallets } = useAllPaymentMethods();

  // Apply client-side filters (payment method + search)
  const filteredTransactions = transactions.filter((t) => {
    if (paymentMethodId && t.payment_method_id !== paymentMethodId) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchDesc = t.description?.toLowerCase().includes(q);
      const matchAmount = String(t.amount).includes(q);
      if (!matchDesc && !matchAmount) return false;
    }
    return true;
  });

  const filteredSummary = filteredTransactions.reduce(
    (acc, t) => {
      const amount = Number(t.amount);
      if (t.category?.type === 'income') acc.income += amount;
      else acc.expense += amount;
      return acc;
    },
    { income: 0, expense: 0 }
  );
  const balance = filteredSummary.income - filteredSummary.expense;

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

        {/* Filters */}
        <TransactionFilters
          memberId={memberId}
          onMemberChange={setMemberId}
          categoryId={categoryId}
          onCategoryChange={setCategoryId}
          paymentMethodId={paymentMethodId}
          onPaymentMethodChange={setPaymentMethodId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          members={members}
          categories={categories}
          accounts={accounts}
          cards={cards}
          wallets={wallets}
        />

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <KPICard title="Receitas" value={filteredSummary.income} icon={TrendingUp} variant="success" />
          <KPICard title="Despesas" value={filteredSummary.expense} icon={TrendingDown} variant="destructive" />
          <KPICard title="Saldo" value={balance} icon={Wallet} variant={balance >= 0 ? "success" : "destructive"} />
        </div>

        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm sm:text-base font-medium">Despesas por Categoria</CardTitle>
            </CardHeader>
            <CardContent>
              <CategoryPieChart transactions={filteredTransactions} type="expense" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm sm:text-base font-medium">Receitas por Categoria</CardTitle>
            </CardHeader>
            <CardContent>
              <CategoryPieChart transactions={filteredTransactions} type="income" />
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
