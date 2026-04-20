import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { useTransactions, Transaction } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useMembers } from '@/hooks/useMembers';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useAuth } from '@/contexts/AuthContext';
import { TransactionFilters } from '@/components/transactions/TransactionFilters';
import { TransactionList } from '@/components/transactions/TransactionList';
import { TransactionDialog } from '@/components/transactions/TransactionDialog';
import { TransferDialog } from '@/components/transactions/TransferDialog';
import { MonthPicker } from '@/components/ui/month-picker';
import { Button } from '@/components/ui/button';
import { Plus, ArrowRightLeft } from 'lucide-react';
import { startOfMonth, endOfMonth, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { formatBRL, formatBRLCompact } from '@/lib/currency';

export default function Transactions() {
  const [searchParams] = useSearchParams();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState({
    month: now.getMonth(),
    year: now.getFullYear(),
  });

  const [memberId, setMemberId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [paymentMethodId, setPaymentMethodId] = useState<string>(searchParams.get('account') || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<'date' | 'amount' | 'description'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const startDate = format(startOfMonth(new Date(selectedMonth.year, selectedMonth.month)), 'yyyy-MM-dd');
  const endDate = format(endOfMonth(new Date(selectedMonth.year, selectedMonth.month)), 'yyyy-MM-dd');

  const { transactions, isLoading, summary, createTransaction, updateTransaction, updateInstallmentGroup, deleteTransaction } = useTransactions({
    period: 'custom',
    startDate,
    endDate,
    memberId: memberId || undefined,
    categoryId: categoryId || undefined,
  });

  const { categories } = useCategories();
  const { members } = useMembers();
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // Buscar pagamentos de fatura do mês atual para abater do total da fatura virtual
  const { data: invoicePaymentsByKey = {} } = useQuery({
    queryKey: ['invoice-payments-month', profile?.household_id, selectedMonth.year, selectedMonth.month],
    enabled: !!profile?.household_id,
    queryFn: async () => {
      const { data } = await supabase
        .from('credit_card_invoice_payments')
        .select('card_id, invoice_month, amount_paid')
        .eq('household_id', profile!.household_id!);
      const map: Record<string, number> = {};
      (data || []).forEach((p: any) => {
        // chave = cardId__invoice_month-de-vencimento (mês do dia 1)
        const k = `${p.card_id}__${p.invoice_month}`;
        map[k] = (map[k] || 0) + Number(p.amount_paid);
      });
      return map;
    },
  });

  // Consolidate credit card transactions per (cardId + invoice_date) into a single virtual entry
  const consolidatedTransactions = useMemo(() => {
    const nonCard: Transaction[] = [];
    const cardGroups = new Map<string, Transaction[]>();

    transactions.forEach((t) => {
      if (t.payment_method_type === 'credit_card' && t.payment_method_id) {
        const key = `${t.payment_method_id}__${t.invoice_date}`;
        if (!cardGroups.has(key)) cardGroups.set(key, []);
        cardGroups.get(key)!.push(t);
      } else {
        nonCard.push(t);
      }
    });

    const consolidated: Transaction[] = [];
    cardGroups.forEach((items, key) => {
      const first = items[0];
      const cardName = cards.find((c) => c.id === first.payment_method_id)?.name || 'Cartão';
      // Total = despesas - receitas (estornos abatem)
      const total = items.reduce((sum, i) => {
        const isIncome = i.category?.type === 'income';
        return sum + (isIncome ? -Number(i.amount) : Number(i.amount));
      }, 0);

      // Pagamentos já feitos para essa fatura (mesmo mês de vencimento)
      const invoiceMonthKey = first.invoice_date ? first.invoice_date.slice(0, 7) + '-01' : '';
      const paymentKey = `${first.payment_method_id}__${invoiceMonthKey}`;
      const paid = invoicePaymentsByKey[paymentKey] || 0;
      const remaining = Math.max(0, total - paid);

      // Oculta a linha virtual quando já foi totalmente paga
      if (remaining <= 0.01 && total > 0) return;

      const monthLabel = format(new Date(first.invoice_date + 'T00:00:00'), 'MM/yyyy');
      const desc = paid > 0
        ? `Fatura ${cardName} - ${monthLabel} (${formatBRL(paid)} de ${formatBRL(total)} pago)`
        : `Fatura ${cardName} - ${monthLabel}`;
      consolidated.push({
        ...first,
        id: `invoice-${key}`,
        amount: remaining,
        description: desc,
        date: first.invoice_date,
        is_paid: false, // fatura virtual nunca afeta saldo
        category: { id: '', name: 'Fatura Cartão', icon: 'credit-card', type: 'expense' },
        installment_number: null,
        installment_total: null,
        // @ts-expect-error virtual flag for UI
        isInvoiceConsolidated: true,
        invoiceCardId: first.payment_method_id,
        invoiceItemsCount: items.length,
      });
    });

    return [...nonCard, ...consolidated];
  }, [transactions, cards, invoicePaymentsByKey]);

  // Filter and sort
  const filteredTransactions = useMemo(() => {
    let result = [...consolidatedTransactions];

    // Filter by payment method
    if (paymentMethodId) {
      result = result.filter(t => t.payment_method_id === paymentMethodId);
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(t =>
        (t.description || '').toLowerCase().includes(q) ||
        (t.category?.name || '').toLowerCase().includes(q) ||
        String(t.amount).includes(q)
      );
    }

    // Sort
    result.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date);
      } else if (sortField === 'amount') {
        cmp = Number(a.amount) - Number(b.amount);
      } else if (sortField === 'description') {
        cmp = (a.description || '').localeCompare(b.description || '');
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [consolidatedTransactions, paymentMethodId, searchQuery, sortField, sortDirection]);

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    await deleteTransaction.mutateAsync(id);
  };

  const handleTogglePaid = async (id: string, currentIsPaid: boolean) => {
    await supabase.from('transactions').update({ is_paid: !currentIsPaid }).eq('id', id);
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['account-balances'] });
    queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
  };

  const handleChangeCategory = async (id: string, categoryId: string) => {
    await updateTransaction.mutateAsync({ id, category_id: categoryId } as any);
  };

  const handleDuplicate = async (t: Transaction) => {
    await createTransaction.mutateAsync({
      amount: Number(t.amount),
      description: t.description ? `${t.description} (cópia)` : undefined,
      date: format(new Date(), 'yyyy-MM-dd'),
      category_id: t.category_id || undefined,
      payment_method_id: t.payment_method_id || undefined,
      payment_method_type: t.payment_method_type || undefined,
      is_paid: t.payment_method_type === 'credit_card' ? false : true,
      receipt_url: t.receipt_url || undefined,
    });
  };

  const handleCloseDialog = (open?: boolean) => {
    if (open === false || open === undefined) {
      setDialogOpen(false);
      setEditingTransaction(null);
    }
  };

  const handleSort = (field: 'date' | 'amount' | 'description') => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Lançamentos</h1>
            <p className="text-muted-foreground">Gerencie suas receitas e despesas</p>
          </div>
          <div className="flex items-center gap-2">
            <MonthPicker value={selectedMonth} onChange={setSelectedMonth} />
            <Button variant="outline" size="icon" onClick={() => setTransferDialogOpen(true)}>
              <ArrowRightLeft className="h-4 w-4" />
            </Button>
            <Button size="icon" onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Summary Cards — only realized values (is_paid=true, not a transfer, not credit card) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <div className="rounded-xl border bg-card p-2 sm:p-4">
            <p className="text-[10px] sm:text-sm text-muted-foreground">Receitas</p>
            <p className="text-sm sm:text-xl font-bold text-success">{formatBRLCompact(summary.income)}</p>
          </div>
          <div className="rounded-xl border bg-card p-2 sm:p-4">
            <p className="text-[10px] sm:text-sm text-muted-foreground">Despesas</p>
            <p className="text-sm sm:text-xl font-bold text-destructive">{formatBRLCompact(summary.expense)}</p>
          </div>
          <div className="rounded-xl border bg-card p-2 sm:p-4">
            <p className="text-[10px] sm:text-sm text-muted-foreground">Saldo</p>
            <p className={`text-sm sm:text-xl font-bold ${summary.balance >= 0 ? 'text-success' : 'text-destructive'}`}>
              {formatBRLCompact(summary.balance)}
            </p>
          </div>
        </div>

        {/* Filters */}
        <TransactionFilters
          memberId={memberId}
          onMemberChange={setMemberId}
          categoryId={categoryId}
          onCategoryChange={setCategoryId}
          paymentMethodId={paymentMethodId}
          onPaymentMethodChange={setPaymentMethodId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          members={members}
          categories={categories}
          accounts={accounts}
          cards={cards}
          wallets={wallets}
        />

        {/* Transaction List */}
        <TransactionList
          transactions={filteredTransactions}
          isLoading={isLoading}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onTogglePaid={handleTogglePaid}
          onDuplicate={handleDuplicate}
          onChangeCategory={handleChangeCategory}
          categories={categories}
          sortField={sortField}
          sortDirection={sortDirection}
          onSort={handleSort}
        />

        {/* Transaction Dialog */}
        <TransactionDialog
          open={dialogOpen}
          onOpenChange={handleCloseDialog}
          transaction={editingTransaction}
          categories={categories}
          onSubmit={async (data) => {
            const { applyToInstallmentGroup, ...txData } = data;
            if (editingTransaction) {
              await updateTransaction.mutateAsync({ id: editingTransaction.id, ...txData });
              if (applyToInstallmentGroup) {
                await updateInstallmentGroup.mutateAsync(applyToInstallmentGroup);
              }
            } else {
              await createTransaction.mutateAsync(txData);
            }
            handleCloseDialog();
          }}
          isSubmitting={createTransaction.isPending || updateTransaction.isPending || updateInstallmentGroup.isPending}
        />

        <TransferDialog
          open={transferDialogOpen}
          onOpenChange={setTransferDialogOpen}
        />
      </div>
    </AppLayout>
  );
}
