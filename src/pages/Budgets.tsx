import { AppLayout } from '@/components/layout/AppLayout';
import { BudgetOverview } from '@/components/dashboard/BudgetOverview';
import { useCategoryBudgets } from '@/hooks/useCategoryBudgets';
import { useCategories } from '@/hooks/useCategories';
import { useTransactions } from '@/hooks/useTransactions';
import { MonthPicker } from '@/components/ui/month-picker';
import { useState } from 'react';
import { startOfMonth, endOfMonth, format } from 'date-fns';

export default function Budgets() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({
    month: now.getMonth(),
    year: now.getFullYear(),
  });

  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");

  const { transactions } = useTransactions({ period: "custom", startDate, endDate });
  const { budgets } = useCategoryBudgets();
  const { categories } = useCategories();

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Limites de Gastos</h1>
            <p className="text-muted-foreground">Acompanhe seus orçamentos mensais por categoria</p>
          </div>
          <MonthPicker value={selectedMonth} onChange={setSelectedMonth} />
        </div>

        <BudgetOverview budgets={budgets} categories={categories} transactions={transactions} />

        {budgets.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <p>Nenhum limite definido ainda.</p>
            <p className="text-sm mt-1">Vá em Configurações → Categorias para definir limites mensais.</p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
