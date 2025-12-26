import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useTransactions, PeriodFilter, Transaction } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useMembers } from '@/hooks/useMembers';
import { TransactionFilters } from '@/components/transactions/TransactionFilters';
import { TransactionList } from '@/components/transactions/TransactionList';
import { TransactionDialog } from '@/components/transactions/TransactionDialog';
import { TransferDialog } from '@/components/transactions/TransferDialog';
import { Button } from '@/components/ui/button';
import { Plus, ArrowRightLeft } from 'lucide-react';

export default function Transactions() {
  const [period, setPeriod] = useState<PeriodFilter>('this-month');
  const [memberId, setMemberId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const { transactions, isLoading, summary, createTransaction, updateTransaction, deleteTransaction } = useTransactions({
    period,
    memberId: memberId || undefined,
    categoryId: categoryId || undefined,
  });

  const { categories } = useCategories();
  const { members } = useMembers();

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    await deleteTransaction.mutateAsync(id);
  };

  const handleCloseDialog = (open?: boolean) => {
    if (open === false || open === undefined) {
      setDialogOpen(false);
      setEditingTransaction(null);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Transações</h1>
            <p className="text-muted-foreground">Gerencie suas receitas e despesas</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setTransferDialogOpen(true)}>
              <ArrowRightLeft className="h-4 w-4 mr-2" />
              Transferir
            </Button>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Nova Transação
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <div className="rounded-xl border bg-card p-2 sm:p-4">
            <p className="text-[10px] sm:text-sm text-muted-foreground">Receitas</p>
            <p className="text-sm sm:text-xl font-bold text-success">R$ {summary.income.toFixed(0)}</p>
          </div>
          <div className="rounded-xl border bg-card p-2 sm:p-4">
            <p className="text-[10px] sm:text-sm text-muted-foreground">Despesas</p>
            <p className="text-sm sm:text-xl font-bold text-destructive">R$ {summary.expense.toFixed(0)}</p>
          </div>
          <div className="rounded-xl border bg-card p-2 sm:p-4">
            <p className="text-[10px] sm:text-sm text-muted-foreground">Saldo</p>
            <p className={`text-sm sm:text-xl font-bold ${summary.balance >= 0 ? 'text-success' : 'text-destructive'}`}>
              R$ {summary.balance.toFixed(0)}
            </p>
          </div>
        </div>

        {/* Filters */}
        <TransactionFilters
          period={period}
          onPeriodChange={setPeriod}
          memberId={memberId}
          onMemberChange={setMemberId}
          categoryId={categoryId}
          onCategoryChange={setCategoryId}
          members={members}
          categories={categories}
        />

        {/* Transaction List */}
        <TransactionList
          transactions={transactions}
          isLoading={isLoading}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

        {/* Transaction Dialog */}
        <TransactionDialog
          open={dialogOpen}
          onOpenChange={handleCloseDialog}
          transaction={editingTransaction}
          categories={categories}
          onSubmit={async (data) => {
            if (editingTransaction) {
              await updateTransaction.mutateAsync({ id: editingTransaction.id, ...data });
            } else {
              await createTransaction.mutateAsync(data);
            }
            handleCloseDialog();
          }}
          isSubmitting={createTransaction.isPending || updateTransaction.isPending}
        />

        {/* Transfer Dialog */}
        <TransferDialog
          open={transferDialogOpen}
          onOpenChange={setTransferDialogOpen}
        />
      </div>
    </AppLayout>
  );
}
