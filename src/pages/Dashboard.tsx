import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MonthPicker } from "@/components/ui/month-picker";
import { useTransactions } from "@/hooks/useTransactions";
import { useAllTransactions } from "@/hooks/useAllTransactions";
import { useAllPaymentMethods } from "@/hooks/usePaymentMethods";
import { usePendingTransactions } from "@/hooks/usePendingTransactions";
import { useCreditCardInvoices } from "@/hooks/useCreditCardInvoices";
import { useRecurringTransactions } from "@/hooks/useRecurringTransactions";
import { useFinancialGoals } from "@/hooks/useFinancialGoals";
import { useCategoryBudgets } from "@/hooks/useCategoryBudgets";
import { useCategories } from "@/hooks/useCategories";
import { useMembers } from "@/hooks/useMembers";
import { startOfMonth, endOfMonth, format } from "date-fns";
import { LayoutDashboard, Users, TrendingUp, FileText } from "lucide-react";

import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { DashboardByMember } from "@/components/dashboard/DashboardByMember";
import { DashboardWealth } from "@/components/dashboard/DashboardWealth";
import { DashboardBills } from "@/components/dashboard/DashboardBills";

export default function Dashboard() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({
    month: now.getMonth(),
    year: now.getFullYear(),
  });

  // Calculate date range from selected month
  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");

  // Data fetching
  const { transactions, summary, isLoading } = useTransactions({
    period: "custom",
    startDate,
    endDate,
  });
  const { transactions: allTransactions } = useAllTransactions();
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const { pendingTransactions } = usePendingTransactions();
  const { invoices: creditCardInvoices } = useCreditCardInvoices(0);
  const { recurring } = useRecurringTransactions();
  const { goals } = useFinancialGoals();
  const { budgets } = useCategoryBudgets();
  const { categories } = useCategories();
  const { members } = useMembers();

  // Calculate totals
  const totalBankBalance = accounts.reduce((sum, acc) => sum + Number(acc.balance || 0), 0);
  const totalWalletBalance = wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
  const totalAvailableCredit = cards.reduce((sum, card) => {
    const available = Number(card.credit_limit || 0) - Number(card.current_balance || 0);
    return sum + available;
  }, 0);

  const totalCreditCardDebt = creditCardInvoices.reduce((sum, inv) => sum + inv.total, 0);
  const totalGoals = goals.reduce((sum, goal) => sum + Number(goal.current_amount || 0), 0);

  // --- CÁLCULOS CORRIGIDOS (BOLETOS + FATURAS) ---

  // 1. Filtra apenas o que não é cartão (Boletos, Pix, etc)
  const pendingBillsOnly = pendingTransactions.filter((t) => (t as any).payment_method_type !== "credit_card");

  // 2. Soma valor dos boletos
  const totalBillsValue = pendingBillsOnly.reduce((sum, t) => {
    const isExpense = t.category?.type === "expense";
    return sum + (isExpense ? Number(t.amount) : 0);
  }, 0);

  // 3. Soma valor total das faturas
  const totalInvoicesValue = creditCardInvoices.reduce((sum, inv) => sum + inv.total, 0);

  // 4. O Grande Total: O que realmente vai sair do bolso
  const realTotalToPay = totalBillsValue + totalInvoicesValue;

  // 5. Contagem real de itens a pagar (Qtd Boletos + Qtd Cartões)
  const realPendingCount = pendingBillsOnly.length + creditCardInvoices.length;

  // Calculo antigo mantido para a aba de Patrimônio se necessário (apenas boletos)
  const totalPendingBills = totalBillsValue;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Visão geral das finanças</p>
          </div>
          <MonthPicker value={selectedMonth} onChange={setSelectedMonth} />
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
              <span className="text-xs sm:text-sm">A Pagar</span>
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
              // Passamos a lista limpa e o total somado
              pendingTransactions={pendingBillsOnly}
              totalPending={realTotalToPay}
              pendingCount={realPendingCount}
              members={members}
              budgets={budgets}
              categories={categories}
            />
          </TabsContent>

          <TabsContent value="members">
            <DashboardByMember transactions={transactions} members={members} wallets={wallets} />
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
              pendingTransactions={pendingTransactions.map((t) => ({
                ...t,
                payment_method_type: (t as any).payment_method_type,
                created_by_profile_id: (t as any).created_by_profile_id,
              }))}
            />
          </TabsContent>

          <TabsContent value="bills">
            <DashboardBills
              pendingTransactions={pendingTransactions.map((t) => ({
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
