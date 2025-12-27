import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Building2, Wallet, Target, CreditCard, FileText, TrendingUp, Construction, User } from 'lucide-react';
import { Member } from '@/hooks/useMembers';
import { FinancialGoal } from '@/hooks/useFinancialGoals';

interface WalletData {
  id: string;
  name: string;
  balance: number | null;
  owner_id: string | null;
}

interface PendingTransaction {
  id: string;
  amount: number;
  created_by_profile_id?: string | null;
  payment_method_type?: string | null;
  category?: {
    type: string;
  } | null;
}

interface DashboardWealthProps {
  totalBankBalance: number;
  totalWalletBalance: number;
  totalAvailableCredit: number;
  totalGoals: number;
  totalCreditCardDebt: number;
  totalPendingBills: number;
  members: Member[];
  wallets: WalletData[];
  goals: FinancialGoal[];
  pendingTransactions: PendingTransaction[];
}

const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  parent: 'Responsável',
  member: 'Membro',
  child: 'Filho(a)',
};

export function DashboardWealth({
  totalBankBalance,
  totalWalletBalance,
  totalAvailableCredit,
  totalGoals,
  totalCreditCardDebt,
  totalPendingBills,
  members,
  wallets,
  goals,
  pendingTransactions,
}: DashboardWealthProps) {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');

  const selectedMember = members.find(m => m.id === selectedMemberId);

  // Calculate filtered values based on member selection
  const filteredData = useMemo(() => {
    if (selectedMemberId === 'all') {
      return {
        walletBalance: totalWalletBalance,
        goalsAmount: totalGoals,
        pendingBills: totalPendingBills,
        bankBalance: totalBankBalance,
        creditCardDebt: totalCreditCardDebt,
      };
    }

    // Filter wallets by owner
    const memberWallets = wallets.filter(w => w.owner_id === selectedMemberId);
    const walletBalance = memberWallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);

    // Filter goals by creator
    const memberGoals = goals.filter(g => g.created_by === selectedMemberId);
    const goalsAmount = memberGoals.reduce((sum, g) => sum + Number(g.current_amount || 0), 0);

    // Filter pending bills by creator
    const memberPending = pendingTransactions.filter(
      t => t.created_by_profile_id === selectedMemberId && 
           t.payment_method_type !== 'credit_card' &&
           t.category?.type === 'expense'
    );
    const pendingBillsAmount = memberPending.reduce((sum, t) => sum + Number(t.amount), 0);

    return {
      walletBalance,
      goalsAmount,
      pendingBills: pendingBillsAmount,
      // Bank accounts and credit cards are shared (household level), not per member
      bankBalance: totalBankBalance,
      creditCardDebt: totalCreditCardDebt,
    };
  }, [selectedMemberId, wallets, goals, pendingTransactions, totalBankBalance, totalWalletBalance, totalGoals, totalPendingBills, totalCreditCardDebt]);

  // Calculate net worth
  const totalAssets = filteredData.bankBalance + filteredData.walletBalance + filteredData.goalsAmount;
  const totalLiabilities = filteredData.creditCardDebt + filteredData.pendingBills;
  const netWorth = totalAssets - totalLiabilities;

  return (
    <div className="space-y-6">
      {/* Member Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <User className="h-5 w-5 text-muted-foreground" />
            <Select value={selectedMemberId} onValueChange={setSelectedMemberId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Selecione um membro" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os membros</SelectItem>
                {members.map(member => (
                  <SelectItem key={member.id} value={member.id}>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={member.avatar_url || undefined} />
                        <AvatarFallback className="text-xs">
                          {member.first_name?.charAt(0) || '?'}
                        </AvatarFallback>
                      </Avatar>
                      {member.first_name || 'Sem nome'}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedMember && (
              <Badge variant="outline">{roleLabels[selectedMember.role || 'member']}</Badge>
            )}
          </div>
        </CardContent>
      </Card>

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
            {selectedMember && (
              <span className="text-sm font-normal text-muted-foreground">
                de {selectedMember.first_name}
              </span>
            )}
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
              {selectedMemberId === 'all' && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span>Saldo em Bancos</span>
                  </div>
                  <span className="font-medium">R$ {filteredData.bankBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-muted-foreground" />
                  <span>Carteiras</span>
                </div>
                <span className="font-medium">R$ {filteredData.walletBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-muted-foreground" />
                  <span>Metas Financeiras</span>
                </div>
                <span className="font-medium">R$ {filteredData.goalsAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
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
              {selectedMemberId === 'all' && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    <span>Faturas de Cartão</span>
                  </div>
                  <span className="font-medium">R$ {filteredData.creditCardDebt.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>Contas a Pagar</span>
                </div>
                <span className="font-medium">R$ {filteredData.pendingBills.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
