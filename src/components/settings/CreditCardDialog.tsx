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
import { useCreditCards, CreditCard } from '@/hooks/usePaymentMethods';

const schema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(100),
  bank: z.string().max(100).optional(),
  credit_limit: z.coerce.number().min(0).default(0),
  closing_day: z.coerce.number().min(1).max(31).default(1),
  due_day: z.coerce.number().min(1).max(31).default(10),
});

type FormData = z.infer<typeof schema>;

interface CreditCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CreditCard | null;
  householdId: string;
}

export function CreditCardDialog({ open, onOpenChange, card, householdId }: CreditCardDialogProps) {
  const { toast } = useToast();
  const { createCard, updateCard } = useCreditCards();
  const isEditing = !!card;

  const { register, handleSubmit, formState: { errors }, reset, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (open) {
      reset(card 
        ? { name: card.name, bank: card.bank || '', credit_limit: card.credit_limit, closing_day: card.closing_day, due_day: card.due_day } 
        : { name: '', bank: '', credit_limit: 0, closing_day: 1, due_day: 10 }
      );
    }
  }, [open, card, reset]);

  const onSubmit = async (data: FormData) => {
    try {
      if (isEditing) {
        await updateCard.mutateAsync({ id: card.id, name: data.name, bank: data.bank || null, credit_limit: data.credit_limit, closing_day: data.closing_day, due_day: data.due_day });
        toast({ title: 'Cartão atualizado!' });
      } else {
        await createCard.mutateAsync({ name: data.name, bank: data.bank || null, credit_limit: data.credit_limit, closing_day: data.closing_day, due_day: data.due_day, household_id: householdId, current_balance: 0 });
        toast({ title: 'Cartão criado!' });
      }
      onOpenChange(false);
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const isPending = createCard.isPending || updateCard.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar' : 'Novo'} Cartão de Crédito</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome do cartão *</Label>
            <Input id="name" placeholder="Ex: Nubank Gold" {...register('name')} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="bank">Banco/Emissor</Label>
            <Input id="bank" placeholder="Ex: Nubank, Itaú..." {...register('bank')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="credit_limit">Limite de crédito</Label>
            <CurrencyInput
              value={watch('credit_limit') ?? 0}
              onChange={(v) => setValue('credit_limit', v, { shouldValidate: true })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="closing_day">Dia fechamento</Label>
              <Input id="closing_day" type="number" min="1" max="31" {...register('closing_day')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="due_day">Dia vencimento</Label>
              <Input id="due_day" type="number" min="1" max="31" {...register('due_day')} />
            </div>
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
