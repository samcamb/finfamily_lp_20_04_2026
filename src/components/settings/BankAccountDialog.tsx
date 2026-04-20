import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useBankAccounts, BankAccount } from '@/hooks/usePaymentMethods';

const schema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(100),
  bank: z.string().max(100).optional(),
  balance: z.coerce.number().default(0),
  balance_date: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface BankAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: BankAccount | null;
  householdId: string;
}

export function BankAccountDialog({ open, onOpenChange, account, householdId }: BankAccountDialogProps) {
  const { toast } = useToast();
  const { createAccount, updateAccount } = useBankAccounts();
  const isEditing = !!account;

  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (open) {
      reset(account
        ? { name: account.name, bank: account.bank || '', balance: account.balance, balance_date: (account as any).balance_date || '' }
        : { name: '', bank: '', balance: 0, balance_date: '' }
      );
    }
  }, [open, account, reset]);

  const onSubmit = async (data: FormData) => {
    try {
      if (isEditing) {
        await updateAccount.mutateAsync({ id: account.id, name: data.name, bank: data.bank || null, balance: data.balance, balance_date: data.balance_date || null } as any);
        toast({ title: 'Conta atualizada!' });
      } else {
        await createAccount.mutateAsync({ name: data.name, bank: data.bank || null, balance: data.balance, balance_date: data.balance_date || null, household_id: householdId, account_type: 'checking' } as any);
        toast({ title: 'Conta criada!' });
      }
      onOpenChange(false);
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const isPending = createAccount.isPending || updateAccount.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar' : 'Nova'} Conta Bancária</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome da conta *</Label>
            <Input id="name" placeholder="Ex: Conta Itaú" {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="bank">Banco</Label>
            <Input id="bank" placeholder="Ex: Itaú, Nubank..." {...register('bank')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="balance">Saldo atual</Label>
            <CurrencyInput
              value={watch('balance') ?? 0}
              onChange={(v) => setValue('balance', v, { shouldValidate: true })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="balance_date">Data do saldo</Label>
            <Input id="balance_date" type="date" {...register('balance_date')} />
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isEditing ? 'Salvar' : 'Criar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
