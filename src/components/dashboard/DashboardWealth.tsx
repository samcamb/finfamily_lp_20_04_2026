import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Building2, Wallet, Target, CreditCard, FileText, TrendingUp, Construction } from 'lucide-react';

interface DashboardWealthProps {
  totalBankBalance: number;
  totalWalletBalance: number;
  totalAvailableCredit: number;
  totalGoals: number;
  totalCreditCardDebt: number;
  totalPendingBills: number;
}

export function DashboardWealth({
  totalBankBalance,
  totalWalletBalance,
  totalAvailableCredit,
  totalGoals,
  totalCreditCardDebt,
  totalPendingBills,
}: DashboardWealthProps) {
  // Calculate net worth
  const totalAssets = totalBankBalance + totalWalletBalance + totalGoals;
  const totalLiabilities = totalCreditCardDebt + totalPendingBills;
  const netWorth = totalAssets - totalLiabilities;

  return (
    <div className="space-y-6">
      {/* Coming Soon Banner */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <Construction className="h-6 w-6 text-primary" />
            <div>
              <p className="font-medium">Fase 2 - Em Desenvolvimento</p>
              <p className="text-sm text-muted-foreground">
                Em breve: categorias de Ativos vs Passivos, investimentos, e histórico de patrimônio.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Net Worth Summary */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Patrimônio Líquido
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={`text-4xl font-bold ${netWorth >= 0 ? 'text-success' : 'text-destructive'}`}>
            R$ {netWorth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Ativos - Passivos = Patrimônio
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Assets */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-success">
              <TrendingUp className="h-5 w-5" />
              Ativos
              <Badge variant="secondary" className="ml-auto">
                R$ {totalAssets.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <span>Saldo em Bancos</span>
                </div>
                <span className="font-medium">R$ {totalBankBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-muted-foreground" />
                  <span>Carteiras</span>
                </div>
                <span className="font-medium">R$ {totalWalletBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-muted-foreground" />
                  <span>Metas Financeiras</span>
                </div>
                <span className="font-medium">R$ {totalGoals.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Liabilities */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-destructive">
              <CreditCard className="h-5 w-5" />
              Passivos
              <Badge variant="destructive" className="ml-auto">
                R$ {totalLiabilities.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  <span>Faturas de Cartão</span>
                </div>
                <span className="font-medium">R$ {totalCreditCardDebt.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>Contas a Pagar</span>
                </div>
                <span className="font-medium">R$ {totalPendingBills.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
