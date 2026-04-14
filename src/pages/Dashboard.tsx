import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { MonthPicker } from "@/components/ui/month-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BudgetOverview } from "@/components/dashboard/BudgetOverview";
import { useTransactions } from "@/hooks/useTransactions";
import { useAllPaymentMethods } from "@/hooks/usePaymentMethods";
import { useCreditCardInvoices } from "@/hooks/useCreditCardInvoices";
import { useCategoryBudgets } from "@/hooks/useCategoryBudgets";
import { useCategories } from "@/hooks/useCategories";
import { startOfMonth, endOfMonth, format } from "date-fns";
import { Building2, CreditCard, Wallet, ChevronRight } from "lucide-react";
import { useAccountBalances } from "@/hooks/useAccountBalances";

export default function Dashboard() {
  const navigate = useNavigate();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({
    month: now.getMonth(),
    year: now.getFullYear(),
  });

  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), "yyyy-MM-dd");

  // Calculate month offset for invoices
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const monthOffset = (selectedMonth.year - currentYear) * 12 + (selectedMonth.month - currentMonth);

  const { transactions } = useTransactions({ period: "custom", startDate, endDate });
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const { invoices } = useCreditCardInvoices(monthOffset);
  const { budgets } = useCategoryBudgets();
  const { categories } = useCategories();

  const { balanceMap } = useAccountBalances();

  const getBalance = (id: string, initialBalance: number) => initialBalance + (balanceMap[id] || 0);

  const totalBankBalance = accounts.reduce((sum, acc) => sum + getBalance(acc.id, Number(acc.balance || 0)), 0);
  const totalWalletBalance = wallets.reduce((sum, w) => sum + getBalance(w.id, Number(w.balance || 0)), 0);
  const totalBalance = totalBankBalance + totalWalletBalance;
  const totalInvoices = invoices.reduce((sum, inv) => sum + inv.total, 0);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Visão Geral</h1>
            <p className="text-muted-foreground">Resumo das suas finanças</p>
          </div>
          <MonthPicker value={selectedMonth} onChange={setSelectedMonth} />
        </div>

        {/* Seção 1 — Minhas Contas */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Minhas Contas
              </CardTitle>
              <span className="text-lg font-bold text-primary">R$ {totalBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            {accounts.map((acc) => (
              <button
                key={acc.id}
                onClick={() => navigate(`/transactions?account=${acc.id}&type=bank_account`)}
                className="flex items-center justify-between w-full p-3 rounded-lg hover:bg-muted/50 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <Building2 className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{acc.name}</p>
                    {acc.bank && <p className="text-xs text-muted-foreground">{acc.bank}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-semibold text-sm ${getBalance(acc.id, Number(acc.balance || 0)) >= 0 ? 'text-success' : 'text-destructive'}`}>
                    R$ {getBalance(acc.id, Number(acc.balance || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </button>
            ))}
            {wallets.map((w) => (
              <button
                key={w.id}
                onClick={() => navigate(`/transactions?account=${w.id}&type=wallet`)}
                className="flex items-center justify-between w-full p-3 rounded-lg hover:bg-muted/50 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-success/10 flex items-center justify-center">
                    <Wallet className="h-4 w-4 text-success" />
                  </div>
                  <p className="font-medium text-sm">{w.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-semibold text-sm ${getBalance(w.id, Number(w.balance || 0)) >= 0 ? 'text-success' : 'text-destructive'}`}>
                    R$ {getBalance(w.id, Number(w.balance || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </button>
            ))}
            {accounts.length === 0 && wallets.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma conta cadastrada</p>
            )}
          </CardContent>
        </Card>

        {/* Seção 2 — Meus Cartões */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-warning" />
                Meus Cartões
              </CardTitle>
              <span className="text-lg font-bold text-destructive">R$ {totalInvoices.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            {invoices.map((inv) => (
              <button
                key={inv.cardId}
                onClick={() => navigate(`/invoices/${inv.cardId}`)}
                className="flex items-center justify-between w-full p-3 rounded-lg hover:bg-muted/50 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-warning/10 flex items-center justify-center">
                    <CreditCard className="h-4 w-4 text-warning" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{inv.cardName}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {inv.isOpen ? 'Aberta' : 'Fechada'} • Vence {format(inv.dueDate, 'dd/MM')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-destructive">
                    R$ {inv.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </button>
            ))}
            {cards.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum cartão cadastrado</p>
            )}
          </CardContent>
        </Card>

        {/* Seção 3 — Meus Limites */}
        <BudgetOverview budgets={budgets} categories={categories} transactions={transactions} />
      </div>
    </AppLayout>
  );
}
