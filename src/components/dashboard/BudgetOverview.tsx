import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { renderCategoryIcon } from '@/components/ui/icon-picker';
import { CategoryBudget } from '@/hooks/useCategoryBudgets';
import { Category } from '@/hooks/useCategories';
import { Transaction } from '@/hooks/useTransactions';
import { Target } from 'lucide-react';
import { formatBRLCompact } from '@/lib/currency';

export type BudgetPaidFilter = 'all' | 'paid' | 'pending';

interface BudgetOverviewProps {
  budgets: CategoryBudget[];
  categories: Category[];
  transactions: Transaction[];
  /** Filter which transactions count toward category consumption. Default: 'all'. */
  paidFilter?: BudgetPaidFilter;
}

const GROUP_ORDER = ['fixas', 'variaveis', 'investimentos', 'wishlist'];
const GROUP_LABELS: Record<string, string> = {
  fixas: 'Fixas (40%)',
  variaveis: 'Variáveis (30%)',
  investimentos: 'Investimentos (20%)',
  wishlist: 'Wish List (10%)',
};

export function BudgetOverview({ budgets, categories, transactions, paidFilter = 'all' }: BudgetOverviewProps) {
  if (budgets.length === 0) return null;

  const expenseByCategory = transactions.reduce((acc, t) => {
    if (t.category?.type === 'expense' && t.category_id) {
      // Apply paid filter
      if (paidFilter === 'paid' && !t.is_paid) return acc;
      if (paidFilter === 'pending' && t.is_paid) return acc;
      acc[t.category_id] = (acc[t.category_id] || 0) + Number(t.amount);
    }
    return acc;
  }, {} as Record<string, number>);

  // 2. O NOVO CÓDIGO (filtra quais barras vão aparecer)
  const expenseBudgets = budgets.filter(budget => {
    // Encontra a categoria deste orçamento
    const categoryInfo = categories.find(c => c.id === budget.category_id);
    // Retorna true (mantém na lista) apenas se a categoria for do tipo despesa
    return categoryInfo?.type === 'expense';
  });
  
  const items = expenseBudgets
    .map(budget => {
      const category = categories.find(c => c.id === budget.category_id);
      if (!category) return null;
      const spent = expenseByCategory[budget.category_id] || 0;
      const pct = budget.monthly_limit > 0 ? (spent / budget.monthly_limit) * 100 : 0;
      return { budget, category, spent, pct };
    })
    .filter(Boolean) as { budget: CategoryBudget; category: Category; spent: number; pct: number }[];

  if (items.length === 0) return null;

  // Group items by budget_group
  const grouped: Record<string, typeof items> = {};
  const ungrouped: typeof items = [];
  
  for (const item of items) {
    const group = item.category.budget_group;
    if (group && GROUP_ORDER.includes(group)) {
      if (!grouped[group]) grouped[group] = [];
      grouped[group].push(item);
    } else {
      ungrouped.push(item);
    }
  }

  const renderItem = (item: typeof items[0], indent = false) => {
    const color = item.pct > 100 ? 'text-destructive' : item.pct >= 80 ? 'text-warning' : 'text-success';
    const progressColor = item.pct > 100 ? '[&>div]:bg-destructive' : item.pct >= 80 ? '[&>div]:bg-warning' : '[&>div]:bg-success';
    return (
      <div key={item.budget.id} className={`space-y-1 ${indent ? 'ml-4' : ''}`}>
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className={color}>
              {renderCategoryIcon(item.category.icon, 'h-3.5 w-3.5')}
            </span>
            <span className="font-medium">{item.category.name}</span>
          </div>
          <span className={`text-xs font-semibold ${color}`}>
            {formatBRLCompact(item.spent)} / {formatBRLCompact(item.budget.monthly_limit)}
          </span>
        </div>
        <Progress value={Math.min(item.pct, 100)} className={`h-2 ${progressColor}`} />
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-2 px-3 sm:px-6">
        <CardTitle className="text-sm sm:text-base font-medium flex items-center gap-2">
          <Target className="h-4 w-4" />
          Orçamento do Mês
        </CardTitle>
      </CardHeader>
      <CardContent className="px-3 sm:px-6 space-y-4">
        {GROUP_ORDER.map(group => {
          const groupItems = grouped[group];
          if (!groupItems || groupItems.length === 0) return null;
          const isVariaveis = group === 'variaveis';
          return (
            <div key={group} className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {GROUP_LABELS[group]}
              </p>
              {groupItems.map(item => renderItem(item, isVariaveis))}
            </div>
          );
        })}
        {ungrouped.length > 0 && (
          <div className="space-y-2">
            {ungrouped.map(item => renderItem(item))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
