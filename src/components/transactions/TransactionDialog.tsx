import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { renderCategoryIcon } from '@/components/ui/icon-picker';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { QuickDateButtons } from '@/components/ui/quick-date-buttons';
import { Transaction } from '@/hooks/useTransactions';
import { Category } from '@/hooks/useCategories';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { format } from 'date-fns';
import { Building2, CreditCard, Wallet, Link } from 'lucide-react';

const transactionSchema = z.object({
  description: z.string().min(1, 'Descrição é obrigatória').max(255),
  amount: z.coerce.number().positive('O valor deve ser positivo'),
  date: z.string().min(1, 'Data é obrigatória'),
  category_id: z.string().optional(),
  payment_method_id: z.string().optional(),
  is_paid: z.boolean().default(true),
  receipt_url: z.string().url().optional().or(z.literal('')),
  installment_total: z.coerce.number().min(1).max(48).optional(),
});

type TransactionFormData = z.infer<typeof transactionSchema>;

interface SubmitData {
  amount: number;
  description?: string;
  date: string;
  category_id?: string;
  payment_method_id?: string;
  payment_method_type?: 'bank_account' | 'credit_card' | 'wallet';
  is_paid?: boolean;
  receipt_url?: string;
  installment_total?: number;
}

interface TransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: Transaction | null;
  categories?: Category[];
  onSubmit?: (data: SubmitData) => Promise<void>;
  isSubmitting?: boolean;
  preselectedPaymentMethod?: {
    type: 'bank_account' | 'credit_card' | 'wallet';
    id: string;
  };
}

export function TransactionDialog({
  open,
  onOpenChange,
  transaction = null,
  categories = [],
  onSubmit,
  isSubmitting = false,
  preselectedPaymentMethod,
}: TransactionDialogProps) {
  const { accounts, cards, wallets } = useAllPaymentMethods();
  const [enableInstallments, setEnableInstallments] = useState(false);
  
  const form = useForm<TransactionFormData>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      amount: 0,
      description: '',
      date: format(new Date(), 'yyyy-MM-dd'),
      category_id: '',
      payment_method_id: '',
      is_paid: true,
      receipt_url: '',
      installment_total: 2,
    },
  });

  const selectedPaymentMethodId = form.watch('payment_method_id');

  useEffect(() => {
    if (transaction) {
      form.reset({
        amount: Number(transaction.amount),
        description: transaction.description || '',
        date: transaction.date,
        category_id: transaction.category_id || '',
        payment_method_id: transaction.payment_method_id || '',
        is_paid: transaction.is_paid,
        receipt_url: transaction.receipt_url || '',
        installment_total: transaction.installment_total || 2,
      });
      setEnableInstallments(!!transaction.installment_total && transaction.installment_total > 1);
    } else {
      form.reset({
        amount: 0,
        description: '',
        date: format(new Date(), 'yyyy-MM-dd'),
        category_id: '',
        payment_method_id: preselectedPaymentMethod?.id || '',
        is_paid: true,
        receipt_url: '',
        installment_total: 2,
      });
      setEnableInstallments(false);
    }
  }, [transaction, form, preselectedPaymentMethod]);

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
    
    await onSubmit?.({
      amount: data.amount,
      description: data.description || undefined,
      date: data.date,
      category_id: data.category_id || undefined,
      payment_method_id: data.payment_method_id || undefined,
      payment_method_type: paymentMethodType,
      is_paid: data.is_paid,
      receipt_url: data.receipt_url || undefined,
      installment_total: enableInstallments ? data.installment_total : undefined,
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
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={transaction ? 'Editar Transação' : 'Nova Transação'}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Descrição *</FormLabel>
                <FormControl>
                  <Input placeholder="Ex: Compras no supermercado" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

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
                    inputMode="decimal"
                    className="text-lg"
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
                            <span className="flex items-center gap-2">
                              {renderCategoryIcon(cat.icon, 'h-3.5 w-3.5')}
                              {cat.name}
                            </span>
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
                            <span className="flex items-center gap-2">
                              {renderCategoryIcon(cat.icon, 'h-3.5 w-3.5')}
                              {cat.name}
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

          {/* Installment toggle - available for all payment methods */}
          {!transaction && (
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <FormLabel className="text-base">Parcelar</FormLabel>
                <p className="text-sm text-muted-foreground">Crediário, carnê, boleto parcelado, etc.</p>
              </div>
              <Switch
                checked={enableInstallments}
                onCheckedChange={setEnableInstallments}
              />
            </div>
          )}

          {enableInstallments && !transaction && (
            <FormField
              control={form.control}
              name="installment_total"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Número de Parcelas</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="2"
                      max="48"
                      inputMode="numeric"
                      {...field}
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    {field.value}x de R$ {(form.watch('amount') / (field.value || 1)).toFixed(2)}
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Data</FormLabel>
                {/* Quick date buttons for mobile */}
                <QuickDateButtons 
                  value={field.value} 
                  onChange={field.onChange}
                  className="mb-2"
                />
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Description moved to top */}

          {/* Paid status toggle */}
          <FormField
            control={form.control}
            name="is_paid"
            render={({ field }) => (
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">Status</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    {field.value ? 'Pago' : 'Pendente'}
                  </p>
                </div>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </div>
            )}
          />

          {/* Receipt URL input */}
          <FormField
            control={form.control}
            name="receipt_url"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <Link className="h-4 w-4" />
                  Link do Comprovante (opcional)
                </FormLabel>
                <FormControl>
                  <Input
                    type="url"
                    placeholder="https://t.me/..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Salvando...' : transaction ? 'Atualizar' : 'Criar'}
            </Button>
          </div>
        </form>
      </Form>
    </ResponsiveDialog>
  );
}
