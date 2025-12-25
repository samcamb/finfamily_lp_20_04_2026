import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Transaction } from '@/hooks/useTransactions';
import { Category } from '@/hooks/useCategories';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { format } from 'date-fns';
import { Building2, CreditCard, Wallet } from 'lucide-react';

const transactionSchema = z.object({
  amount: z.coerce.number().positive('O valor deve ser positivo'),
  description: z.string().max(255).optional(),
  date: z.string().min(1, 'Data é obrigatória'),
  category_id: z.string().optional(),
  payment_method_id: z.string().optional(),
});

type TransactionFormData = {
  amount: number;
  description?: string;
  date: string;
  category_id?: string;
  payment_method_id?: string;
};

interface SubmitData extends TransactionFormData {
  payment_method_type?: 'bank_account' | 'credit_card' | 'wallet';
}

interface TransactionDialogProps {
  open: boolean;
  onOpenChange: () => void;
  transaction: Transaction | null;
  categories: Category[];
  onSubmit: (data: SubmitData) => Promise<void>;
  isSubmitting: boolean;
}

export function TransactionDialog({
  open,
  onOpenChange,
  transaction,
  categories,
  onSubmit,
  isSubmitting,
}: TransactionDialogProps) {
  const { accounts, cards, wallets } = useAllPaymentMethods();
  
  const form = useForm<TransactionFormData>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      amount: 0,
      description: '',
      date: format(new Date(), 'yyyy-MM-dd'),
      category_id: '',
      payment_method_id: '',
    },
  });

  useEffect(() => {
    if (transaction) {
      form.reset({
        amount: Number(transaction.amount),
        description: transaction.description || '',
        date: transaction.date,
        category_id: transaction.category_id || '',
        payment_method_id: transaction.payment_method_id || '',
      });
    } else {
      form.reset({
        amount: 0,
        description: '',
        date: format(new Date(), 'yyyy-MM-dd'),
        category_id: '',
        payment_method_id: '',
      });
    }
  }, [transaction, form]);

  const handleSubmit = async (data: TransactionFormData) => {
    let paymentMethodType: 'bank_account' | 'credit_card' | 'wallet' | undefined;
    
    if (data.payment_method_id) {
      if (accounts.some(a => a.id === data.payment_method_id)) {
        paymentMethodType = 'bank_account';
      } else if (cards.some(c => c.id === data.payment_method_id)) {
        paymentMethodType = 'credit_card';
      } else if (wallets.some(w => w.id === data.payment_method_id)) {
        paymentMethodType = 'wallet';
      }
    }
    
    await onSubmit({
      ...data,
      category_id: data.category_id || undefined,
      payment_method_id: data.payment_method_id || undefined,
      payment_method_type: paymentMethodType,
    });
  };

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');

  const getPaymentMethodIcon = (type: 'bank_account' | 'credit_card' | 'wallet') => {
    switch (type) {
      case 'bank_account':
        return <Building2 className="h-4 w-4 mr-2" />;
      case 'credit_card':
        return <CreditCard className="h-4 w-4 mr-2" />;
      case 'wallet':
        return <Wallet className="h-4 w-4 mr-2" />;
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{transaction ? 'Editar Transação' : 'Nova Transação'}</DialogTitle>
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

            <FormField
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoria</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione uma categoria" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {incomeCategories.length > 0 && (
                        <>
                          <SelectItem value="header-income" disabled className="font-semibold text-success">
                            Receitas
                          </SelectItem>
                          {incomeCategories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              {cat.name}
                            </SelectItem>
                          ))}
                        </>
                      )}
                      {expenseCategories.length > 0 && (
                        <>
                          <SelectItem value="header-expense" disabled className="font-semibold text-destructive">
                            Despesas
                          </SelectItem>
                          {expenseCategories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              {cat.name}
                            </SelectItem>
                          ))}
                        </>
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="payment_method_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Método de Pagamento</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um método" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {accounts.length > 0 && (
                        <>
                          <SelectItem value="header-bank" disabled className="font-semibold text-muted-foreground">
                            <span className="flex items-center">
                              <Building2 className="h-4 w-4 mr-2" />
                              Contas Bancárias
                            </span>
                          </SelectItem>
                          {accounts.map((account) => (
                            <SelectItem key={account.id} value={account.id}>
                              <span className="flex items-center">
                                {getPaymentMethodIcon('bank_account')}
                                {account.name}
                              </span>
                            </SelectItem>
                          ))}
                        </>
                      )}
                      {cards.length > 0 && (
                        <>
                          <SelectItem value="header-card" disabled className="font-semibold text-muted-foreground">
                            <span className="flex items-center">
                              <CreditCard className="h-4 w-4 mr-2" />
                              Cartões de Crédito
                            </span>
                          </SelectItem>
                          {cards.map((card) => (
                            <SelectItem key={card.id} value={card.id}>
                              <span className="flex items-center">
                                {getPaymentMethodIcon('credit_card')}
                                {card.name}
                              </span>
                            </SelectItem>
                          ))}
                        </>
                      )}
                      {wallets.length > 0 && (
                        <>
                          <SelectItem value="header-wallet" disabled className="font-semibold text-muted-foreground">
                            <span className="flex items-center">
                              <Wallet className="h-4 w-4 mr-2" />
                              Carteiras
                            </span>
                          </SelectItem>
                          {wallets.map((wallet) => (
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
                  <FormMessage />
                </FormItem>
              )}
            />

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
                    <Textarea
                      placeholder="Ex: Compras no supermercado"
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={onOpenChange}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Salvando...' : transaction ? 'Atualizar' : 'Criar'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
