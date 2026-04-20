import { useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
// Progress import removed — using inline bar to allow color tokens
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCreditCardInvoices } from '@/hooks/useCreditCardInvoices';
import { useCreditCards } from '@/hooks/usePaymentMethods';
import { useCategories } from '@/hooks/useCategories';
import { useTransactions, Transaction } from '@/hooks/useTransactions';
import { PayInvoiceDialog } from '@/components/invoices/PayInvoiceDialog';
import { TransactionDialog } from '@/components/transactions/TransactionDialog';
import { InlineCategorySelect } from '@/components/transactions/InlineCategorySelect';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import {
  ChevronLeft, ChevronRight, CreditCard, Calendar, Clock, ArrowLeft,
  Plus, Banknote, CheckCircle2, MoreHorizontal, Pencil, Copy, Trash2,
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { EditInvoicePaymentDialog } from '@/components/invoices/EditInvoicePaymentDialog';
import { formatBRL } from '@/lib/currency';
import { PersonalBankerBadge } from '@/components/PersonalBankerBadge';

export default function InvoiceDetail() {
  const { cardId } = useParams<{ cardId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  // Read ?month=YYYY-MM and compute initial offset relative to current month.
  // When absent, default to current month (offset 0). Arrows still work normally.
  const initialMonthOffset = useMemo(() => {
    const monthParam = searchParams.get('month');
    if (!monthParam) return 0;
    const m = /^(\d{4})-(\d{2})$/.exec(monthParam);
    if (!m) return 0;
    const targetYear = parseInt(m[1], 10);
    const targetMonth = parseInt(m[2], 10) - 1; // 0-indexed
    const today = new Date();
    return (targetYear - today.getFullYear()) * 12 + (targetMonth - today.getMonth());
  }, [searchParams]);
  const [monthOffset, setMonthOffset] = useState(initialMonthOffset);
  const { invoices, isLoading } = useCreditCardInvoices(monthOffset);
  const { cards } = useCreditCards();
  const { categories } = useCategories();
  const { updateTransaction, deleteTransaction, createTransaction } = useTransactions({ period: 'all' });

  const [payingInvoice, setPayingInvoice] = useState<{
    cardId: string; cardName: string; total: number;
    periodLabel: string; periodStart?: string; periodEnd?: string;
    invoiceMonth?: string; paidAmount?: number;
  } | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [addingPurchase, setAddingPurchase] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingPayment, setEditingPayment] = useState<{ id: string; amount: number; paid_at: string; transaction_id?: string | null } | null>(null);
  const [deletePaymentId, setDeletePaymentId] = useState<{ id: string; transactionId: string | null } | null>(null);

  const card = cards.find(c => c.id === cardId);
  const invoice = invoices.find(inv => inv.cardId === cardId);

  // === Card limit usage: sum of CC transactions grouped by invoice month,
  // minus payments already made for that invoice month. ===
  const { data: usedAmount = 0 } = useQuery({
    queryKey: ['card-limit-used', cardId, profile?.household_id],
    enabled: !!cardId && !!profile?.household_id,
    queryFn: async () => {
      // 1. Sum all CC transactions for this card grouped by invoice_month
      // Income (estornos) reduces the total of the invoice
      const { data: txs } = await supabase
        .from('transactions')
        .select('amount, invoice_date, category:categories(type)')
        .eq('household_id', profile!.household_id!)
        .eq('payment_method_id', cardId!)
        .eq('payment_method_type', 'credit_card');

      const totalsByMonth: Record<string, number> = {};
      for (const t of txs || []) {
        if (!t.invoice_date) continue;
        const monthKey = t.invoice_date.slice(0, 7) + '-01';
        const isIncome = (t.category as any)?.type === 'income';
        const signed = isIncome ? -Number(t.amount) : Number(t.amount);
        totalsByMonth[monthKey] = (totalsByMonth[monthKey] || 0) + signed;
      }

      // 2. Sum payments per invoice month
      const { data: payments } = await supabase
        .from('credit_card_invoice_payments')
        .select('amount_paid, invoice_month')
        .eq('household_id', profile!.household_id!)
        .eq('card_id', cardId!);

      const paidByMonth: Record<string, number> = {};
      for (const p of payments || []) {
        paidByMonth[p.invoice_month] = (paidByMonth[p.invoice_month] || 0) + Number(p.amount_paid);
      }

      // 3. used = sum of (total - paid) for each month, never negative
      let used = 0;
      for (const [month, total] of Object.entries(totalsByMonth)) {
        const paid = paidByMonth[month] || 0;
        used += Math.max(0, total - paid);
      }
      return used;
    },
  });

  const limit = Number(card?.credit_limit || 0);
  const usagePct = limit > 0 ? Math.min(100, (usedAmount / limit) * 100) : 0;
  const usageColor = usagePct >= 90 ? 'text-destructive' : usagePct >= 70 ? 'text-warning' : 'text-success';

  const monthLabel = invoice?.period.label || format(
    new Date(new Date().setMonth(new Date().getMonth() + monthOffset)),
    'MMMM yyyy', { locale: ptBR }
  );

  const handleChangeCategory = async (txId: string, categoryId: string) => {
    await updateTransaction.mutateAsync({ id: txId, category_id: categoryId } as any);
    queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['card-limit-used'] });
    queryClient.invalidateQueries({ queryKey: ['all-transactions'] });
    toast.success('Categoria atualizada');
  };

  const handleDuplicate = async (t: any) => {
    await createTransaction.mutateAsync({
      amount: Number(t.amount),
      description: t.description ? `${t.description} (cópia)` : undefined,
      date: format(new Date(), 'yyyy-MM-dd'),
      category_id: t.category_id || undefined,
      payment_method_id: t.payment_method_id || undefined,
      payment_method_type: t.payment_method_type || undefined,
      is_paid: false,
    });
    toast.success('Lançamento duplicado');
  };

  const handleDelete = async (id: string) => {
    await deleteTransaction.mutateAsync(id);
    queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['card-limit-used'] });
    queryClient.invalidateQueries({ queryKey: ['all-transactions'] });
    toast.success('Lançamento excluído');
  };

  const handleDeletePayment = async (paymentId: string, transactionId: string | null) => {
    try {
      // Reverter o lançamento espelho na conta de origem (se houver)
      if (transactionId) {
        await supabase.from('transactions').delete().eq('id', transactionId);
      }
      const { error } = await supabase
        .from('credit_card_invoice_payments')
        .delete()
        .eq('id', paymentId);
      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['card-limit-used'] });
      queryClient.invalidateQueries({ queryKey: ['all-transactions'] });
      toast.success('Pagamento excluído');
    } catch (e: any) {
      console.error('Delete payment error:', e);
      toast.error('Erro ao excluir pagamento');
    }
  };

  // Separar despesas e estornos para mostrar no resumo
  const { totalExpenses, totalEstornos } = useMemo(() => {
    let exp = 0;
    let est = 0;
    invoice?.transactions.forEach((t) => {
      const isIncome = t.category?.type === 'income';
      if (isIncome) est += Number(t.amount);
      else exp += Number(t.amount);
    });
    return { totalExpenses: exp, totalEstornos: est };
  }, [invoice]);

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/invoices')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3 flex-1">
            <div className="h-10 w-10 rounded-full bg-warning/10 flex items-center justify-center">
              <CreditCard className="h-5 w-5 text-warning" />
            </div>
            <div>
              <h1 className="text-xl font-bold">{card?.name || 'Cartão'}</h1>
              {card?.bank && <p className="text-sm text-muted-foreground">{card.bank}</p>}
            </div>
          </div>
          {invoice && (() => {
            const isPaid = invoice.isPaid;
            const isPartial = !isPaid && invoice.paidAmount > 0;
            const statusLabel = isPaid ? 'PAGA' : isPartial ? 'PARCIAL' : invoice.isOpen ? 'ABERTA' : 'FECHADA';
            const statusVariant = isPaid ? 'default' : isPartial ? 'secondary' : invoice.isOpen ? 'secondary' : 'destructive';
            return (
              <Badge variant={statusVariant as any} className={`text-xs ${isPaid ? 'bg-success text-success-foreground' : ''}`}>
                {statusLabel}
              </Badge>
            );
          })()}
        </div>

        {/* Limite do cartão */}
        {limit > 0 && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-medium">Limite do cartão</p>
                <p className="text-xs text-muted-foreground">
                  R$ {usedAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de R$ {limit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full transition-all ${usagePct >= 90 ? 'bg-destructive' : usagePct >= 70 ? 'bg-warning' : 'bg-success'}`}
                  style={{ width: `${usagePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className={usageColor}>{usagePct.toFixed(0)}% utilizado</span>
                <span className="font-medium text-success">
                  Disponível: R$ {(limit - usedAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Month Navigation */}
        <div className="flex items-center justify-between">
          <Button variant="outline" size="icon" onClick={() => setMonthOffset(prev => prev - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-medium capitalize">{monthLabel}</span>
          <Button variant="outline" size="icon" onClick={() => setMonthOffset(prev => prev + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {isLoading ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Carregando...</CardContent></Card>
        ) : !invoice ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Nenhuma fatura encontrada</CardContent></Card>
        ) : (
          <>
            {/* Info Boxes */}
            <div className="grid grid-cols-2 gap-3">
              <Card className="p-0">
                <CardContent className="p-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
                    <Calendar className="h-3.5 w-3.5" />
                    <span className="text-xs">Fechamento</span>
                  </div>
                  <p className="font-semibold">Dia {invoice.closingDay}</p>
                </CardContent>
              </Card>
              <Card className="p-0">
                <CardContent className="p-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span className="text-xs">Vencimento</span>
                  </div>
                  <p className="font-semibold">{format(invoice.dueDate, 'dd/MM/yyyy')}</p>
                </CardContent>
              </Card>
            </div>

            {/* Total + Actions */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Valor da Fatura</p>
                    <p className="text-2xl font-bold text-destructive">
                      {formatBRL(invoice.total)}
                    </p>
                    {totalEstornos > 0 && (
                      <div className="text-xs mt-1 space-y-0.5">
                        <p className="text-muted-foreground">
                          Despesas: <span className="font-medium text-foreground">{formatBRL(totalExpenses)}</span>
                        </p>
                        <p className="text-muted-foreground">
                          Estornos: <span className="font-medium text-success">−{formatBRL(totalEstornos)}</span>
                        </p>
                      </div>
                    )}
                    {invoice.paidAmount > 0 && !invoice.isPaid && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Pago {formatBRL(invoice.paidAmount)} • Restam {formatBRL(Math.max(0, invoice.total - invoice.paidAmount))}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {(() => {
                      const remaining = Math.max(0, invoice.total - invoice.paidAmount);
                      const canPay = invoice.total > 0 && remaining > 0.01;
                      return (
                        <>
                          <Button variant="outline" size="sm" onClick={() => setAddingPurchase(true)}>
                            <Plus className="h-4 w-4 mr-1" />
                            Nova Compra
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setPayingInvoice({
                              cardId: invoice.cardId,
                              cardName: invoice.cardName,
                              total: invoice.total,
                              periodLabel: invoice.period.label,
                              periodStart: format(invoice.period.start, 'yyyy-MM-dd'),
                              periodEnd: format(invoice.period.end, 'yyyy-MM-dd'),
                              invoiceMonth: invoice.invoiceMonth,
                              paidAmount: invoice.paidAmount,
                            })}
                            disabled={!canPay}
                          >
                            <Banknote className="h-4 w-4 mr-1" />
                            {invoice.isPaid ? 'Paga' : invoice.paidAmount > 0 ? 'Pagar Restante' : 'Pagar'}
                          </Button>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Payment History */}
            {invoice.payments.length > 0 && (
              <Card className="border-success/30 bg-success/5">
                <CardContent className="p-4 space-y-2">
                  <p className="text-sm font-medium text-success">
                    {invoice.isPaid
                      ? '✓ Fatura paga'
                      : `Pago parcialmente: ${formatBRL(invoice.paidAmount)} de ${formatBRL(invoice.total)}`}
                  </p>
                  <div className="space-y-1">
                    {invoice.payments.map(p => (
                      <div key={p.id} className="text-xs flex items-center justify-between gap-2 py-1">
                        <span className="text-muted-foreground flex-1">
                          {format(new Date(p.paid_at), 'dd/MM/yyyy')} via {p.source_name}
                        </span>
                        <span className="font-medium text-foreground">
                          {formatBRL(p.amount)}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setEditingPayment({
                              id: p.id,
                              amount: p.amount,
                              paid_at: p.paid_at,
                              transaction_id: p.transaction_id,
                            })}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => setDeletePaymentId({ id: p.id, transactionId: p.transaction_id })}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Transactions */}
            <Card>
              <CardContent className="p-0">
                <div className="p-4 border-b">
                  <p className="font-medium text-sm">{invoice.transactions.length} lançamentos</p>
                </div>
                {invoice.transactions.length > 0 ? (
                  <div className="divide-y">
                    {invoice.transactions.map((t) => {
                      const isEstorno = t.category?.type === 'income';
                      return (
                      <div key={t.id} className="flex items-start justify-between gap-3 p-4">
                        <div className="flex-1 min-w-0 space-y-1.5">
                          {/* Title row */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-sm">{t.description || 'Sem descrição'}</p>
                            {isEstorno && (
                              <Badge className="text-[10px] font-normal px-1.5 py-0 bg-success/15 text-success hover:bg-success/15 border-success/30">
                                Estorno
                              </Badge>
                            )}
                            {t.profile?.first_name && (
                              <Badge variant="outline" className="text-[10px] font-normal px-1.5 py-0">
                                {t.profile.first_name}
                              </Badge>
                            )}
                            <PersonalBankerBadge actedByAdminId={(t as any).acted_by_admin_id} />
                            {t.installment_total && t.installment_total > 1 && (
                              <Badge variant="outline" className="text-xs">
                                {t.installment_number}/{t.installment_total}
                              </Badge>
                            )}
                            {t.is_paid && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                          </div>
                          {/* Meta row: inline category + date */}
                          <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                            <InlineCategorySelect
                              current={t.category as any}
                              categories={categories}
                              onChange={(catId) => handleChangeCategory(t.id, catId)}
                            />
                            <span>•</span>
                            <span>{format(new Date(t.date + 'T00:00:00'), 'dd/MM/yyyy')}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`font-semibold text-sm ${isEstorno ? 'text-success' : 'text-destructive'}`}>
                            {isEstorno ? '−' : ''}{formatBRL(Number(t.amount))}
                          </span>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setEditingTx(t as any)}>
                                <Pencil className="h-4 w-4 mr-2" /> Editar
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleDuplicate(t)}>
                                <Copy className="h-4 w-4 mr-2" /> Duplicar
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => setDeleteId(t.id)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="h-4 w-4 mr-2" /> Excluir
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-8">Nenhum lançamento nesta fatura</p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <PayInvoiceDialog
        open={!!payingInvoice}
        onOpenChange={(open) => !open && setPayingInvoice(null)}
        invoice={payingInvoice}
      />

      {addingPurchase && cardId && (
        <TransactionDialog
          open={addingPurchase}
          onOpenChange={(open) => { if (!open) setAddingPurchase(false); }}
          categories={categories}
          preselectedPaymentMethod={{ type: 'credit_card', id: cardId }}
          onSubmit={async (data) => {
            await createTransaction.mutateAsync(data);
            queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
            queryClient.invalidateQueries({ queryKey: ['card-limit-used'] });
            setAddingPurchase(false);
          }}
        />
      )}

      {editingTx && (
        <TransactionDialog
          open={!!editingTx}
          onOpenChange={(open) => { if (!open) setEditingTx(null); }}
          transaction={editingTx}
          categories={categories}
          onSubmit={async (data) => {
            await updateTransaction.mutateAsync({ id: editingTx.id, ...data } as any);
            queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
            queryClient.invalidateQueries({ queryKey: ['card-limit-used'] });
            setEditingTx(null);
            toast.success('Lançamento atualizado');
          }}
        />
      )}

      <EditInvoicePaymentDialog
        open={!!editingPayment}
        onOpenChange={(open) => !open && setEditingPayment(null)}
        payment={editingPayment}
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O lançamento será removido da fatura.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (deleteId) { handleDelete(deleteId); setDeleteId(null); } }}
              className="bg-destructive hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deletePaymentId} onOpenChange={() => setDeletePaymentId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pagamento?</AlertDialogTitle>
            <AlertDialogDescription>
              O pagamento será removido e o lançamento espelho na conta de origem também será excluído. A fatura voltará a aparecer como pendente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deletePaymentId) {
                  handleDeletePayment(deletePaymentId.id, deletePaymentId.transactionId);
                  setDeletePaymentId(null);
                }
              }}
              className="bg-destructive hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
