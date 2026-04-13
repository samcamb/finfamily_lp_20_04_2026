import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { renderCategoryIcon } from '@/components/ui/icon-picker';
import { CategoryBudget } from '@/hooks/useCategoryBudgets';
import { Category } from '@/hooks/useCategories';
import { Transaction } from '@/hooks/useTransactions';
import { Target } from 'lucide-react';

interface BudgetOverviewProps {
  budgets: CategoryBudget[];
  categories: Category[];
  transactions: Transaction[];
}

export function BudgetOverview({ budgets, categories, transactions }: BudgetOverviewProps) {
  if (budgets.length === 0) return null;

  const expenseByCategory = transactions.reduce((acc, t) => {
    if (t.category?.type === 'expense' && t.category_id) {
      acc[t.category_id] = (acc[t.category_id] || 0) + Number(t.amount);
    }
    return acc;
  }, {} as Record<string, number>);

  const items = budgets
    .map(budget => {
      const category = categories.find(c => c.id === budget.category_id);
      if (!category) return null;
      const spent = expenseByCategory[budget.category_id] || 0;
      const pct = budget.monthly_limit > 0 ? (spent / budget.monthly_limit) * 100 : 0;
      return { budget, category, spent, pct };
    })
    .filter(Boolean) as { budget: CategoryBudget; category: Category; spent: number; pct: number }[];

  if (items.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2 px-3 sm:px-6">
        <CardTitle className="text-sm sm:text-base font-medium flex items-center gap-2">
          <Target className="h-4 w-4" />
          Orçamento do Mês
        </CardTitle>
      </CardHeader>
      <CardContent className="px-3 sm:px-6 space-y-3">
        {items.map(({ budget, category, spent, pct }) => {
          const color = pct > 100 ? 'text-destructive' : pct >= 80 ? 'text-warning' : 'text-success';
          const progressColor = pct > 100 ? '[&>div]:bg-destructive' : pct >= 80 ? '[&>div]:bg-warning' : '[&>div]:bg-success';
          return (
            <div key={budget.id} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className={color}>
                    {renderCategoryIcon(category.icon, 'h-3.5 w-3.5')}
                  </span>
                  <span className="font-medium">{category.name}</span>
                </div>
                <span className={`text-xs font-semibold ${color}`}>
                  R$ {spent.toFixed(0)} / R$ {budget.monthly_limit.toFixed(0)}
                </span>
              </div>
              <Progress value={Math.min(pct, 100)} className={`h-2 ${progressColor}`} />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
