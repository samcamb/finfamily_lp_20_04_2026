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
  // ... (hooks existentes)
  const { pendingTransactions, totalPending, pendingCount } = usePendingTransactions();
  const { invoices: creditCardInvoices } = useCreditCardInvoices(0); // 0 = faturas atuais/abertas

  // --- CÁLCULOS CORRIGIDOS ---

  // 1. Calcula apenas Boletos/Pix pendentes (Remove cartões para não duplicar)
  const pendingBillsOnly = pendingTransactions.filter(
    t => (t as any).payment_method_type !== 'credit_card'
  );
  
  const totalBillsValue = pendingBillsOnly.reduce((sum, t) => {
    const isExpense = t.category?.type === 'expense';
    return sum + (isExpense ? Number(t.amount) : 0);
  }, 0);

  // 2. Calcula total das Faturas
  const totalInvoicesValue = creditCardInvoices.reduce((sum, inv) => sum + inv.total, 0);

  // 3. O Grande Total: O que realmente vai sair do bolso
  const realTotalToPay = totalBillsValue + totalInvoicesValue;
  
  // Contagem real de itens a pagar (Qtd Boletos + Qtd Faturas)
  const realPendingCount = pendingBillsOnly.length + creditCardInvoices.length;

  // ... (resto do código)

  return (
    <AppLayout>
      {/* ... Header ... */}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList ...>
          {/* ... outras tabs ... */}
          {/* MUDANÇA VISUAL: Renomear para "A Pagar" */}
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
            
            // --- AQUI ESTÁ A MÁGICA: Passamos os totais unificados ---
            pendingTransactions={pendingBillsOnly} // Passamos a lista limpa
            totalPending={realTotalToPay}          // Valor: Boletos + Faturas
            pendingCount={realPendingCount}        // Qtd: Boletos + Faturas
            // ----------------------------------------------------------
            
            members={members}
          />
        </TabsContent>

        {/* ... (Conteúdo das outras abas mantém igual) ... */}
        
        <TabsContent value="bills">
             <DashboardBills ... />
        </TabsContent>

      </Tabs>
    </AppLayout>
  );
}