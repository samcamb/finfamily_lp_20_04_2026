import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useAccountBalances } from '@/hooks/useAccountBalances';
import { useCategories } from '@/hooks/useCategories';
import { useAuth } from '@/contexts/AuthContext';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CreditCard, Wallet, Building2 } from 'lucide-react';
import { formatBRL } from '@/lib/currency';

interface PayInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: {
    cardId: string;
    cardName: string;
    total: number;
    periodLabel: string;
    periodStart?: string;
    periodEnd?: string;
    /** First day of due-date month, e.g. "2026-04-01". Falls back to current month if absent. */
    invoiceMonth?: string;
    /** Already-paid amount on this invoice — used to show "remaining" and prefill input */
    paidAmount?: number;
  } | null;
}

export function PayInvoiceDialog({ open, onOpenChange, invoice }: PayInvoiceDialogProps) {
  const [amount, setAmount] = useState<number>(0);
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [sourceType, setSourceType] = useState<'bank_account' | 'wallet'>('bank_account');
  const [sourceId, setSourceId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { accounts, wallets } = useAllPaymentMethods();
  const { balanceMap } = useAccountBalances();
  const { categories } = useCategories();
  const { profile } = useAuth();
  const { effectiveHouseholdId, effectiveProfileId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const remaining = invoice ? Math.max(0, invoice.total - (invoice.paidAmount || 0)) : 0;

  useEffect(() => {
    if (invoice) {
      setAmount(remaining);
      setPaymentDate(new Date().toISOString().split('T')[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice]);

  useEffect(() => {
    setSourceId('');
  }, [sourceType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || !sourceId || !effectiveHouseholdId) return;

    setIsSubmitting(true);
    try {
      // Find or create "Pagamento Fatura" expense category
      let paymentCategory = categories.find(
        c => c.name.toLowerCase().includes('pagamento fatura') && c.type === 'expense'
      );

      if (!paymentCategory) {
        const { data } = await supabase
          .from('categories')
          .insert({
            name: 'Pagamento Fatura',
            type: 'expense',
            icon: 'credit-card',
            household_id: effectiveHouseholdId,
            acted_by_admin_id: actedByAdminId,
          })
          .select()
          .single();
        paymentCategory = data;
      }

      const paidValue = amount;
      const txDate = paymentDate || new Date().toISOString().split('T')[0];
      const paidAtISO = new Date(txDate + 'T12:00:00').toISOString();

      // 1. Create the expense transaction in source bank/wallet
      const { data: insertedTx, error: insertError } = await supabase
        .from('transactions')
        .insert({
          amount: paidValue,
          description: `Pagamento Fatura ${invoice.cardName} - ${invoice.periodLabel}`,
          date: txDate,
          category_id: paymentCategory?.id,
          household_id: effectiveHouseholdId,
          created_by_profile_id: effectiveProfileId ?? profile?.id ?? null,
          acted_by_admin_id: actedByAdminId,
          payment_method_id: sourceId,
          payment_method_type: sourceType,
          is_paid: true,
          is_transfer: false,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // 2. Record the payment against the invoice month
      const invoiceMonth = invoice.invoiceMonth ||
        `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`;

      const { error: paymentError } = await supabase
        .from('credit_card_invoice_payments')
        .insert({
          card_id: invoice.cardId,
          invoice_month: invoiceMonth,
          amount_paid: paidValue,
          paid_at: paidAtISO,
          source_payment_method_id: sourceId,
          source_payment_method_type: sourceType,
          transaction_id: insertedTx?.id,
          household_id: effectiveHouseholdId,
          created_by_profile_id: effectiveProfileId ?? profile?.id ?? null,
          acted_by_admin_id: actedByAdminId,
        });

      if (paymentError) throw paymentError;

      // 3. Invalidate all relevant queries
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['all-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['card-limit-used'] });

      const isFull = paidValue >= remaining - 0.01;
      toast.success(isFull ? 'Fatura paga com sucesso!' : `Pagamento parcial de ${formatBRL(paidValue)} registrado`);
      onOpenChange(false);
    } catch (err) {
      console.error('Pay invoice error:', err);
      toast.error('Erro ao pagar fatura');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!invoice) return null;

  const sources = sourceType === 'bank_account' ? accounts : wallets;

  const realBalance = (sourceId: string) => {
    const source = sources.find(s => s.id === sourceId);
    if (!source) return 0;
    const initial = Number(source.balance || 0);
    const delta = balanceMap[source.id] || 0;
    return initial + delta;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Pagar Fatura
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-4 rounded-lg bg-muted/50 space-y-1">
            <p className="text-sm text-muted-foreground">Cartão</p>
            <p className="font-semibold">{invoice.cardName}</p>
            <p className="text-sm text-muted-foreground">Fatura de {invoice.periodLabel}</p>
            {(invoice.paidAmount || 0) > 0 && (
              <p className="text-xs text-success mt-1">
                Já pago: R$ {(invoice.paidAmount || 0).toFixed(2)} / R$ {invoice.total.toFixed(2)}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Valor do Pagamento</Label>
            <CurrencyInput value={amount} onChange={setAmount} />
            <p className="text-xs text-muted-foreground">
              Restante a pagar: {formatBRL(remaining)}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Data do Pagamento</Label>
            <Input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Pode usar uma data anterior para registrar pagamentos retroativos.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Pagar com</Label>
            <Select value={sourceType} onValueChange={(v) => setSourceType(v as 'bank_account' | 'wallet')}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank_account">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Conta Bancária
                  </div>
                </SelectItem>
                <SelectItem value="wallet">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4" />
                    Carteira
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Conta de Origem</Label>
            <Select value={sourceId} onValueChange={setSourceId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a conta" />
              </SelectTrigger>
              <SelectContent>
                {sources.map((source) => {
                  const initial = Number(source.balance || 0);
                  const delta = balanceMap[source.id] || 0;
                  const real = initial + delta;
                  return (
                    <SelectItem key={source.id} value={source.id}>
                      {source.name} — R$ {real.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {sourceId && (
              <p className="text-xs text-muted-foreground">
                Saldo atual: R$ {realBalance(sourceId).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            )}
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={isSubmitting || !sourceId}>
              {isSubmitting ? 'Pagando...' : 'Pagar Fatura'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
