import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Transaction } from '@/hooks/useTransactions';
import { format, parseISO, startOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface MonthlyEvolutionChartProps {
  transactions: Transaction[];
}

export function MonthlyEvolutionChart({ transactions }: MonthlyEvolutionChartProps) {
  // Get last 6 months
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = subMonths(new Date(), 5 - i);
    return {
      month: format(startOfMonth(date), 'yyyy-MM'),
      label: format(date, 'MMM', { locale: ptBR }),
    };
  });

  const data = months.map(({ month, label }) => {
    const monthTransactions = transactions.filter(t => {
      // Use invoice_date so credit card spend lands in the actual cash-out month
      const refDate = (t as any).invoice_date || t.date;
      const transactionMonth = format(parseISO(refDate), 'yyyy-MM');
      return transactionMonth === month;
    });

    const income = monthTransactions
      .filter(t => t.category?.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const expense = monthTransactions
      .filter(t => t.category?.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    return {
      name: label,
      receitas: income,
      despesas: expense,
      saldo: income - expense,
    };
  });

  return (
    <ResponsiveContainer width="100%" height={250}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="colorReceitas" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.3} />
            <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorDespesas" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="hsl(var(--destructive))" stopOpacity={0.3} />
            <stop offset="95%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis 
          dataKey="name" 
          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
          axisLine={{ stroke: 'hsl(var(--border))' }}
          tickLine={false}
        />
        <YAxis 
          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
          axisLine={{ stroke: 'hsl(var(--border))' }}
          tickLine={false}
          tickFormatter={(value) => `R$${value}`}
        />
        <Tooltip
          formatter={(value: number, name: string) => [
            `R$ ${value.toFixed(2)}`,
            name.charAt(0).toUpperCase() + name.slice(1)
          ]}
          contentStyle={{
            backgroundColor: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '8px',
          }}
        />
        <Area
          type="monotone"
          dataKey="receitas"
          stroke="hsl(var(--success))"
          fillOpacity={1}
          fill="url(#colorReceitas)"
          strokeWidth={2}
        />
        <Area
          type="monotone"
          dataKey="despesas"
          stroke="hsl(var(--destructive))"
          fillOpacity={1}
          fill="url(#colorDespesas)"
          strokeWidth={2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
