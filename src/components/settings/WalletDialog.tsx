import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useWallets, Wallet } from '@/hooks/usePaymentMethods';
import { useMembers } from '@/hooks/useMembers';
import { useUserRoles } from '@/hooks/useUserRoles';

const schema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(100),
  balance: z.coerce.number().default(0),
  owner_id: z.string().nullable().default(null),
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
  const { members } = useMembers();
  const { getRoleForUser } = useUserRoles();
  const isEditing = !!wallet;

  // Get children (users with 'child' role)
  const children = members.filter(m => getRoleForUser(m.id) === 'child');

  const { register, handleSubmit, formState: { errors }, reset, control, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (open) {
      reset(wallet 
        ? { name: wallet.name, balance: wallet.balance, owner_id: wallet.owner_id } 
        : { name: '', balance: 0, owner_id: null }
      );
    }
  }, [open, wallet, reset]);

  const onSubmit = async (data: FormData) => {
    try {
      const ownerValue = data.owner_id === 'shared' ? null : data.owner_id;
      
      if (isEditing) {
        await updateWallet.mutateAsync({ 
          id: wallet.id, 
          name: data.name, 
          balance: data.balance,
          owner_id: ownerValue
        });
        toast({ title: 'Carteira atualizada!' });
      } else {
        await createWallet.mutateAsync({ 
          name: data.name, 
          balance: data.balance, 
          household_id: householdId,
          owner_id: ownerValue
        });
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
            <CurrencyInput
              value={watch('balance') ?? 0}
              onChange={(v) => setValue('balance', v, { shouldValidate: true })}
            />
          </div>

          {children.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="owner_id">Dono da carteira</Label>
              <Controller
                name="owner_id"
                control={control}
                render={({ field }) => (
                  <Select 
                    value={field.value || 'shared'} 
                    onValueChange={(value) => field.onChange(value === 'shared' ? null : value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o dono" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="shared">Compartilhada (Família)</SelectItem>
                      {children.map(child => (
                        <SelectItem key={child.id} value={child.id}>
                          {child.first_name || 'Sem nome'} (Filho)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">
                Carteiras atribuídas a um filho só serão visíveis para esse filho.
              </p>
            </div>
          )}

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