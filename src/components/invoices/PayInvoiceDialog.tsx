import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useTransfers } from '@/hooks/useTransfers';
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
  } | null;
}

export function PayInvoiceDialog({ open, onOpenChange, invoice }: PayInvoiceDialogProps) {
  const [amount, setAmount] = useState('');
  const [sourceType, setSourceType] = useState<'bank_account' | 'wallet'>('bank_account');
  const [sourceId, setSourceId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { accounts, wallets } = useAllPaymentMethods();
  const { createTransfer } = useTransfers();

  useEffect(() => {
    if (invoice) {
      setAmount(invoice.total.toFixed(2));
    }
  }, [invoice]);

  useEffect(() => {
    // Reset source when type changes
    setSourceId('');
  }, [sourceType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || !sourceId) return;

    setIsSubmitting(true);
    try {
      await createTransfer.mutateAsync({
        from_account_type: sourceType,
        from_account_id: sourceId,
        to_account_type: 'credit_card',
        to_account_id: invoice.cardId,
        amount: parseFloat(amount),
        description: `Pagamento Fatura ${invoice.cardName} - ${invoice.periodLabel}`,
        date: new Date().toISOString().split('T')[0],
      });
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
