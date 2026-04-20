import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil } from 'lucide-react';

interface EditInvoicePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: {
    id: string;
    amount: number;
    paid_at: string;
    transaction_id?: string | null;
  } | null;
}

/**
 * Edita valor e data de um pagamento de fatura já realizado.
 * Mantém o lançamento espelho em `transactions` em sincronia.
 */
export function EditInvoicePaymentDialog({ open, onOpenChange, payment }: EditInvoicePaymentDialogProps) {
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (payment) {
      setAmount(payment.amount);
      setDate(payment.paid_at.split('T')[0]);
    }
  }, [payment]);

  const handleSave = async () => {
    if (!payment) return;
    setSaving(true);
    try {
      const isoDate = new Date(date + 'T12:00:00').toISOString();

      const { error: payErr } = await supabase
        .from('credit_card_invoice_payments')
        .update({ amount_paid: amount, paid_at: isoDate })
        .eq('id', payment.id);
      if (payErr) throw payErr;

      // Sync the mirror transaction in the source account
      if (payment.transaction_id) {
        const { error: txErr } = await supabase
          .from('transactions')
          .update({ amount, date })
          .eq('id', payment.transaction_id);
        if (txErr) throw txErr;
      }

      queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['card-limit-used'] });

      toast.success('Pagamento atualizado');
      onOpenChange(false);
    } catch (e: any) {
      console.error('Edit payment error:', e);
      toast.error('Erro ao atualizar pagamento');
    } finally {
      setSaving(false);
    }
  };

  if (!payment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" />
            Editar Pagamento
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Valor pago</Label>
            <CurrencyInput value={amount} onChange={setAmount} />
          </div>
          <div className="space-y-2">
            <Label>Data do pagamento</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving || amount <= 0}>
            {saving ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
