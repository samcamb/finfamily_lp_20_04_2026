import { Link } from 'react-router-dom';
import { KPICard } from '@/components/ui/kpi-card';
import { EmptyState } from '@/components/EmptyState';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { MonthlyEvolutionChart } from '@/components/charts/MonthlyEvolutionChart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { TrendingUp, TrendingDown, Wallet, Building2, CreditCard, Clock, ArrowRight } from 'lucide-react';
import { Transaction } from '@/hooks/useTransactions';
import { Member } from '@/hooks/useMembers';

// Em src/components/dashboard/DashboardOverview.tsx

// ... (imports)

export function DashboardOverview({
  // ... (props)
  totalPending,
  pendingCount,
  // ...
}: DashboardOverviewProps) {

  // ...

  return (
    <div className="space-y-6">
      {/* ... KPIs ... */}

      {/* Pending Bills Card Melhorado */}
      {totalPending > 0 && (
        <Card className="border-warning/30 bg-warning/5">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning/10">
                  <Clock className="h-5 w-5 text-warning" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total a Pagar (Boletos + Faturas)</p>
                  <p className="text-xl font-bold text-warning">R$ {totalPending.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">
                    {pendingCount} compromissos pendentes
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" asChild>
                {/* Redireciona para a aba detalhada de contas */}
                {/* Nota: Você precisará ajustar a navegação ou usar um onClick para mudar a Tab se estiver na mesma página */}
                <Link to="/dashboard?tab=bills"> 
                  Detalhes
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Link>
              </Button>
            </div>
            
            {/* Opcional: Uma barra de progresso visual aqui ficaria ótima */}
          </CardContent>
        </Card>
      )}

      {/* ... Resto do componente ... */}