import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { KPICard } from '@/components/ui/kpi-card';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { TrendingUp, TrendingDown, Wallet, User } from 'lucide-react';
import { Transaction } from '@/hooks/useTransactions';
import { Member } from '@/hooks/useMembers';

interface DashboardByMemberProps {
  transactions: Transaction[];
  members: Member[];
  wallets: { id: string; name: string; balance: number | null; owner_id: string | null }[];
}

const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  parent: 'Responsável',
  member: 'Membro',
  child: 'Filho(a)',
};

export function DashboardByMember({ transactions, members, wallets }: DashboardByMemberProps) {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');

  const filteredTransactions = useMemo(() => {
    if (selectedMemberId === 'all') return transactions;
    return transactions.filter(t => t.created_by_profile_id === selectedMemberId);
  }, [transactions, selectedMemberId]);

  const summary = useMemo(() => {
    const income = filteredTransactions
      .filter(t => t.category?.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0);
    const expense = filteredTransactions
      .filter(t => t.category?.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0);
    return { income, expense, balance: income - expense };
  }, [filteredTransactions]);

  const memberWallets = useMemo(() => {
    if (selectedMemberId === 'all') return wallets;
    return wallets.filter(w => w.owner_id === selectedMemberId);
  }, [wallets, selectedMemberId]);

  const totalWalletBalance = memberWallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);

  const selectedMember = members.find(m => m.id === selectedMemberId);

  // Get transaction count per member for the "all" view
  const memberStats = useMemo(() => {
    return members.map(member => {
      const memberTransactions = transactions.filter(t => t.created_by_profile_id === member.id);
      const expense = memberTransactions
        .filter(t => t.category?.type === 'expense')
        .reduce((sum, t) => sum + Number(t.amount), 0);
      const income = memberTransactions
        .filter(t => t.category?.type === 'income')
        .reduce((sum, t) => sum + Number(t.amount), 0);
      const memberWallet = wallets.filter(w => w.owner_id === member.id);
      const walletBalance = memberWallet.reduce((sum, w) => sum + Number(w.balance || 0), 0);
      
      return {
        member,
        transactionCount: memberTransactions.length,
        expense,
        income,
        walletBalance,
      };
    });
  }, [members, transactions, wallets]);

  return (
    <div className="space-y-6">
      {/* Member Selector */}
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

      {selectedMemberId === 'all' ? (
        /* All Members View */
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {memberStats.map(({ member, transactionCount, expense, income, walletBalance }) => (
            <Card 
              key={member.id} 
              className="cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => setSelectedMemberId(member.id)}
            >
              <CardContent className="pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={member.avatar_url || undefined} />
                    <AvatarFallback>
                      {member.first_name?.charAt(0) || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{member.first_name || 'Sem nome'}</p>
                    <Badge variant="secondary" className="text-xs">
                      {roleLabels[member.role || 'member']}
                    </Badge>
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Transações</span>
                    <span className="font-medium">{transactionCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Receitas</span>
                    <span className="text-success font-medium">R$ {income.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Despesas</span>
                    <span className="text-destructive font-medium">R$ {expense.toFixed(2)}</span>
                  </div>
                  {walletBalance > 0 && (
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="text-muted-foreground">Carteira</span>
                      <span className="font-medium">R$ {walletBalance.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        /* Single Member View */
        <>
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <KPICard title="Receitas" value={summary.income} icon={TrendingUp} variant="success" />
            <KPICard title="Despesas" value={summary.expense} icon={TrendingDown} variant="destructive" />
            <KPICard title="Saldo" value={summary.balance} icon={Wallet} variant={summary.balance >= 0 ? 'success' : 'destructive'} />
          </div>

          {/* Member Wallets */}
          {memberWallets.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Carteiras de {selectedMember?.first_name}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {memberWallets.map(wallet => (
                    <div key={wallet.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div className="flex items-center gap-3">
                        <Wallet className="h-5 w-5 text-muted-foreground" />
                        <span>{wallet.name}</span>
                      </div>
                      <span className="font-semibold">R$ {Number(wallet.balance || 0).toFixed(2)}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-2 font-medium">
                    <span>Total</span>
                    <span>R$ {totalWalletBalance.toFixed(2)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Expense Chart */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Despesas por Categoria</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryPieChart transactions={filteredTransactions} type="expense" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Receitas por Categoria</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryPieChart transactions={filteredTransactions} type="income" />
              </CardContent>
            </Card>
          </div>

          {/* Recent Transactions */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">Últimas Transações</CardTitle>
            </CardHeader>
            <CardContent>
              {filteredTransactions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Nenhuma transação encontrada para este membro.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredTransactions.slice(0, 10).map((t) => (
                    <div key={t.id} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div>
                        <p className="font-medium">{t.description || t.category?.name || 'Transação'}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(t.date).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <span className={t.category?.type === 'income' ? 'text-success font-semibold' : 'text-destructive font-semibold'}>
                        {t.category?.type === 'income' ? '+' : '-'} R$ {Number(t.amount).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
