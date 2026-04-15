import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useCategories } from '@/hooks/useCategories';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CreditCard, Wallet, Building2 } from 'lucide-react';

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
  } | null;
}

export function PayInvoiceDialog({ open, onOpenChange, invoice }: PayInvoiceDialogProps) {
  const [amount, setAmount] = useState('');
  const [sourceType, setSourceType] = useState<'bank_account' | 'wallet'>('bank_account');
  const [sourceId, setSourceId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { accounts, wallets } = useAllPaymentMethods();
  const { categories } = useCategories();
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (invoice) {
      setAmount(invoice.total.toFixed(2));
    }
  }, [invoice]);

  useEffect(() => {
    setSourceId('');
  }, [sourceType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || !sourceId || !profile?.household_id || !profile?.id) return;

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
            household_id: profile.household_id,
          })
          .select()
          .single();
        paymentCategory = data;
      }

      // 1. Create a SINGLE expense transaction in the source bank/wallet
      const { error: insertError } = await supabase
        .from('transactions')
        .insert({
          amount: parseFloat(amount),
          description: `Pagamento Fatura ${invoice.cardName} - ${invoice.periodLabel}`,
          date: new Date().toISOString().split('T')[0],
          category_id: paymentCategory?.id,
          household_id: profile.household_id,
          created_by_profile_id: profile.id,
          payment_method_id: sourceId,
          payment_method_type: sourceType,
          is_paid: true,
          is_transfer: true,
          linked_transfer_id: invoice.cardId, // reference to which card was paid
        });

      if (insertError) throw insertError;

      // 2. Mark all transactions in this invoice period as paid
      if (invoice.periodStart && invoice.periodEnd) {
        const { error: updateError } = await supabase
          .from('transactions')
          .update({ is_paid: true })
          .eq('household_id', profile.household_id)
          .eq('payment_method_id', invoice.cardId)
          .eq('payment_method_type', 'credit_card')
          .gte('date', invoice.periodStart)
          .lte('date', invoice.periodEnd);

        if (updateError) throw updateError;
      }

      // 3. Invalidate all relevant queries
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });

      toast.success('Fatura paga com sucesso!');
      onOpenChange(false);
    } catch {
      toast.error('Erro ao pagar fatura');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!invoice) return null;

  const sources = sourceType === 'bank_account' ? accounts : wallets;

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
          </div>

          <div className="space-y-2">
            <Label>Valor do Pagamento</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">R$</span>
              <Input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-10"
                required
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Total da fatura: R$ {invoice.total.toFixed(2)}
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
                {sources.map((source) => (
                  <SelectItem key={source.id} value={source.id}>
                    {source.name} - R$ {Number(source.balance || 0).toFixed(2)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
