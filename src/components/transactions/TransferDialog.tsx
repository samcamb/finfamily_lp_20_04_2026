import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useTransfers } from '@/hooks/useTransfers';
import { format } from 'date-fns';
import { Building2, CreditCard, Wallet, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

const transferSchema = z.object({
  amount: z.coerce.number().positive('O valor deve ser positivo'),
  description: z.string().max(255).optional(),
  date: z.string().min(1, 'Data é obrigatória'),
  from_account_id: z.string().min(1, 'Selecione a conta de origem'),
  to_account_id: z.string().min(1, 'Selecione a conta de destino'),
}).refine((data) => data.from_account_id !== data.to_account_id, {
  message: "Contas de origem e destino devem ser diferentes",
  path: ["to_account_id"],
});

type TransferFormData = z.infer<typeof transferSchema>;

interface TransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TransferDialog({ open, onOpenChange }: TransferDialogProps) {
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const { createTransfer } = useTransfers();
  
  const form = useForm<TransferFormData>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      amount: 0,
      description: '',
      date: format(new Date(), 'yyyy-MM-dd'),
      from_account_id: '',
      to_account_id: '',
    },
  });

  const getAccountType = (id: string): 'bank_account' | 'credit_card' | 'wallet' => {
    if (accounts.some(a => a.id === id)) return 'bank_account';
    if (cards.some(c => c.id === id)) return 'credit_card';
    return 'wallet';
  };

  const handleSubmit = async (data: TransferFormData) => {
    try {
      await createTransfer.mutateAsync({
        amount: data.amount,
        description: data.description,
        date: data.date,
        from_account_id: data.from_account_id,
        from_account_type: getAccountType(data.from_account_id),
        to_account_id: data.to_account_id,
        to_account_type: getAccountType(data.to_account_id),
      });
      toast.success('Transferência realizada com sucesso!');
      form.reset();
      onOpenChange(false);
    } catch (error) {
      toast.error('Erro ao realizar transferência');
    }
  };

  const getPaymentMethodIcon = (type: 'bank_account' | 'credit_card' | 'wallet') => {
    switch (type) {
      case 'bank_account':
        return <Building2 className="h-4 w-4 mr-2" />;
      case 'credit_card':
        return <CreditCard className="h-4 w-4 mr-2" />;
      case 'wallet':
        return <Wallet className="h-4 w-4 mr-2" />;
    }
  };

  const allAccounts = [
    ...accounts.map(a => ({ ...a, type: 'bank_account' as const })),
    ...cards.map(c => ({ ...c, type: 'credit_card' as const })),
    ...wallets.map(w => ({ ...w, type: 'wallet' as const })),
  ];

  const renderAccountSelect = (field: any, excludeId?: string) => (
    <Select onValueChange={field.onChange} value={field.value}>
      <FormControl>
        <SelectTrigger>
          <SelectValue placeholder="Selecione uma conta" />
        </SelectTrigger>
      </FormControl>
      <SelectContent>
        {accounts.filter(a => a.id !== excludeId).length > 0 && (
          <>
            <SelectItem value="header-bank" disabled className="font-semibold text-muted-foreground">
              Contas Bancárias
            </SelectItem>
            {accounts.filter(a => a.id !== excludeId).map((account) => (
              <SelectItem key={account.id} value={account.id}>
                <span className="flex items-center">
                  {getPaymentMethodIcon('bank_account')}
                  {account.name}
                </span>
              </SelectItem>
            ))}
          </>
        )}
        {cards.filter(c => c.id !== excludeId).length > 0 && (
          <>
            <SelectItem value="header-card" disabled className="font-semibold text-muted-foreground">
              Cartões de Crédito
            </SelectItem>
            {cards.filter(c => c.id !== excludeId).map((card) => (
              <SelectItem key={card.id} value={card.id}>
                <span className="flex items-center">
                  {getPaymentMethodIcon('credit_card')}
                  {card.name}
                </span>
              </SelectItem>
            ))}
          </>
        )}
        {wallets.filter(w => w.id !== excludeId).length > 0 && (
          <>
            <SelectItem value="header-wallet" disabled className="font-semibold text-muted-foreground">
              Carteiras
            </SelectItem>
            {wallets.filter(w => w.id !== excludeId).map((wallet) => (
              <SelectItem key={wallet.id} value={wallet.id}>
                <span className="flex items-center">
                  {getPaymentMethodIcon('wallet')}
                  {wallet.name}
                </span>
              </SelectItem>
            ))}
          </>
        )}
      </SelectContent>
    </Select>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova Transferência</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Valor (R$)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-[1fr,auto,1fr] gap-2 items-end">
              <FormField
                control={form.control}
                name="from_account_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>De</FormLabel>
                    {renderAccountSelect(field, form.watch('to_account_id'))}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <ArrowRight className="h-5 w-5 text-muted-foreground mb-2" />
              <FormField
                control={form.control}
                name="to_account_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Para</FormLabel>
                    {renderAccountSelect(field, form.watch('from_account_id'))}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Data</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrição (opcional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex: Transferência para poupança" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createTransfer.isPending}>
                {createTransfer.isPending ? 'Transferindo...' : 'Transferir'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}