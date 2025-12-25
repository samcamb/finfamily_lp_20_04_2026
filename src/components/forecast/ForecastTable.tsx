import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MonthlyForecast } from '@/hooks/useRecurringTransactions';
import { cn } from '@/lib/utils';

interface ForecastTableProps {
  data: MonthlyForecast[];
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

export function ForecastTable({ data }: ForecastTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Projeção Mensal Detalhada</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mês</TableHead>
                <TableHead className="text-right">Receitas</TableHead>
                <TableHead className="text-right">Despesas</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
                <TableHead className="text-right">Acumulado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => (
                <TableRow key={row.month}>
                  <TableCell className="font-medium">{row.monthLabel}</TableCell>
                  <TableCell className="text-right text-success">
                    {formatCurrency(row.income)}
                  </TableCell>
                  <TableCell className="text-right text-destructive">
                    {formatCurrency(row.expenses)}
                  </TableCell>
                  <TableCell className={cn(
                    "text-right font-medium",
                    row.balance >= 0 ? "text-success" : "text-destructive"
                  )}>
                    {formatCurrency(row.balance)}
                  </TableCell>
                  <TableCell className={cn(
                    "text-right font-medium",
                    row.accumulated >= 0 ? "text-primary" : "text-destructive"
                  )}>
                    {formatCurrency(row.accumulated)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
