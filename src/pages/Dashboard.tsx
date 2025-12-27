import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MonthPicker } from '@/components/ui/month-picker';
import { useTransactions } from '@/hooks/useTransactions';
import { useAllTransactions } from '@/hooks/useAllTransactions';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { usePendingTransactions } from '@/hooks/usePendingTransactions';
import { useCreditCardInvoices } from '@/hooks/useCreditCardInvoices';
import { useRecurringTransactions } from '@/hooks/useRecurringTransactions';
import { useFinancialGoals } from '@/hooks/useFinancialGoals';
import { useMembers } from '@/hooks/useMembers';
import { startOfMonth, endOfMonth, format } from 'date-fns';
import { LayoutDashboard, Users, TrendingUp, FileText } from 'lucide-react';

import { DashboardOverview } from '@/components/dashboard/DashboardOverview';
import { DashboardByMember } from '@/components/dashboard/DashboardByMember';
import { DashboardWealth } from '@/components/dashboard/DashboardWealth';
import { DashboardBills } from '@/components/dashboard/DashboardBills';

export default function Dashboard() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({ 
    month: now.getMonth(), 
    year: now.getFullYear() 
  });

  // Calculate date range from selected month
  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), 'yyyy-MM-dd');
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), 'yyyy-MM-dd');

  // Data fetching
  const { transactions, summary, isLoading } = useTransactions({ 
    period: 'custom',
    startDate,
    endDate 
  });
  const { transactions: allTransactions } = useAllTransactions();
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const { pendingTransactions, totalPending, pendingCount } = usePendingTransactions();
  const { invoices: creditCardInvoices } = useCreditCardInvoices(0);
  const { recurring } = useRecurringTransactions();
  const { goals } = useFinancialGoals();
  const { members } = useMembers();

  // Calculate totals
  const totalBankBalance = accounts.reduce((sum, acc) => sum + Number(acc.balance || 0), 0);
  const totalWalletBalance = wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
  const totalAvailableCredit = cards.reduce((sum, card) => {
    const available = Number(card.credit_limit || 0) - Number(card.current_balance || 0);
    return sum + available;
  }, 0);
  // Use credit card invoices total instead of card.current_balance
  const totalCreditCardDebt = creditCardInvoices.reduce((sum, inv) => sum + inv.total, 0);
  const totalGoals = goals.reduce((sum, goal) => sum + Number(goal.current_amount || 0), 0);
  
  // Total pending bills (excluding credit card transactions)
  const totalPendingBills = pendingTransactions
    .filter(t => (t as any).payment_method_type !== 'credit_card')
    .reduce((sum, t) => {
      const isExpense = t.category?.type === 'expense';
      return sum + (isExpense ? Number(t.amount) : 0);
    }, 0);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Visão geral das finanças</p>
          </div>
          <MonthPicker 
            value={selectedMonth} 
            onChange={setSelectedMonth} 
          />
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:inline-grid">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4 hidden sm:block" />
              <span className="text-xs sm:text-sm">Visão Geral</span>
            </TabsTrigger>
            <TabsTrigger value="members" className="flex items-center gap-2">
              <Users className="h-4 w-4 hidden sm:block" />
              <span className="text-xs sm:text-sm">Por Membro</span>
            </TabsTrigger>
            <TabsTrigger value="wealth" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 hidden sm:block" />
              <span className="text-xs sm:text-sm">Patrimônio</span>
            </TabsTrigger>
            <TabsTrigger value="bills" className="flex items-center gap-2">
              <FileText className="h-4 w-4 hidden sm:block" />
              <span className="text-xs sm:text-sm">Contas</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <DashboardOverview
              transactions={transactions}
              allTransactions={allTransactions}
              summary={summary}
              isLoading={isLoading}
              totalBankBalance={totalBankBalance}
              totalWalletBalance={totalWalletBalance}
              totalAvailableCredit={totalAvailableCredit}
              pendingTransactions={pendingTransactions}
              totalPending={totalPending}
              pendingCount={pendingCount}
              members={members}
            />
          </TabsContent>

          <TabsContent value="members">
            <DashboardByMember
              transactions={transactions}
              members={members}
              wallets={wallets}
            />
          </TabsContent>

          <TabsContent value="wealth">
            <DashboardWealth
              totalBankBalance={totalBankBalance}
              totalWalletBalance={totalWalletBalance}
              totalAvailableCredit={totalAvailableCredit}
              totalGoals={totalGoals}
              totalCreditCardDebt={totalCreditCardDebt}
              totalPendingBills={totalPendingBills}
              members={members}
              wallets={wallets}
              goals={goals}
              pendingTransactions={pendingTransactions.map(t => ({
                ...t,
                payment_method_type: (t as any).payment_method_type,
                created_by_profile_id: (t as any).created_by_profile_id,
              }))}
            />
          </TabsContent>

          <TabsContent value="bills">
            <DashboardBills
              pendingTransactions={pendingTransactions.map(t => ({
                ...t,
                payment_method_type: (t as any).payment_method_type,
                created_by_profile_id: (t as any).created_by_profile_id,
              }))}
              creditCardInvoices={creditCardInvoices}
              recurringTransactions={recurring}
              members={members}
              startDate={startDate}
              endDate={endDate}
            />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
