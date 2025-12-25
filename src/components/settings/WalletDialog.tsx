import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useWallets, Wallet } from '@/hooks/usePaymentMethods';

const schema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(100),
  balance: z.coerce.number().default(0),
});

type FormData = z.infer<typeof schema>;

interface WalletDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallet: Wallet | null;
  householdId: string;
}

export function WalletDialog({ open, onOpenChange, wallet, householdId }: WalletDialogProps) {
  const { toast } = useToast();
  const { createWallet, updateWallet } = useWallets();
  const isEditing = !!wallet;

  const { register, handleSubmit, formState: { errors }, reset } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (open) {
      reset(wallet ? { name: wallet.name, balance: wallet.balance } : { name: '', balance: 0 });
    }
  }, [open, wallet, reset]);

  const onSubmit = async (data: FormData) => {
    try {
      if (isEditing) {
        await updateWallet.mutateAsync({ id: wallet.id, name: data.name, balance: data.balance });
        toast({ title: 'Carteira atualizada!' });
      } else {
        await createWallet.mutateAsync({ name: data.name, balance: data.balance, household_id: householdId });
        toast({ title: 'Carteira criada!' });
      }
      onOpenChange(false);
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const isPending = createWallet.isPending || updateWallet.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar' : 'Nova'} Carteira</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome da carteira *</Label>
            <Input id="name" placeholder="Ex: Dinheiro, Pix..." {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="balance">Saldo atual</Label>
            <Input id="balance" type="number" step="0.01" placeholder="0.00" {...register('balance')} />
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
