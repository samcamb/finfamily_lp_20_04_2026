import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { CalendarIcon, Building2, CreditCard, Wallet } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { RecurringTransaction, CreateRecurringData, UpdateRecurringData } from '@/hooks/useRecurringTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';

interface RecurringTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: RecurringTransaction | null;
  onSave: (data: CreateRecurringData | UpdateRecurringData) => void;
  isLoading?: boolean;
  defaultType?: 'income' | 'expense';
}

export function RecurringTransactionDialog({ 
  open, 
  onOpenChange, 
  transaction, 
  onSave, 
  isLoading,
  defaultType = 'expense'
}: RecurringTransactionDialogProps) {
  const { categories } = useCategories();
  const { allMethods: paymentMethods } = useAllPaymentMethods();
  
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>(defaultType);
  const [frequency, setFrequency] = useState<'monthly' | 'weekly' | 'yearly'>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [categoryId, setCategoryId] = useState<string>('');
  const [paymentMethodType, setPaymentMethodType] = useState<string>('');
  const [paymentMethodId, setPaymentMethodId] = useState<string>('');
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date | undefined>();

  const isEditing = !!transaction;

  useEffect(() => {
    if (transaction) {
      setName(transaction.name);
      setAmount(transaction.amount.toString());
      setType(transaction.type);
      setFrequency(transaction.frequency);
      setDayOfMonth(transaction.day_of_month.toString());
      setCategoryId(transaction.category_id || '');
      setPaymentMethodType(transaction.payment_method_type || '');
      setPaymentMethodId(transaction.payment_method_id || '');
      setStartDate(new Date(transaction.start_date));
      setEndDate(transaction.end_date ? new Date(transaction.end_date) : undefined);
    } else {
      setName('');
      setAmount('');
      setType(defaultType);
      setFrequency('monthly');
      setDayOfMonth('1');
      setCategoryId('');
      setPaymentMethodType('');
      setPaymentMethodId('');
      setStartDate(new Date());
      setEndDate(undefined);
    }
  }, [transaction, open, defaultType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const data = {
      name,
      amount: parseFloat(amount.replace(/[^\d.,]/g, '').replace(',', '.')),
      type,
      frequency,
      day_of_month: parseInt(dayOfMonth),
      category_id: categoryId || null,
      payment_method_type: paymentMethodType as 'bank_account' | 'credit_card' | 'wallet' | null || null,
      payment_method_id: paymentMethodId || null,
      start_date: format(startDate, 'yyyy-MM-dd'),
      end_date: endDate ? format(endDate, 'yyyy-MM-dd') : null,
    };

    if (isEditing && transaction) {
      onSave({ id: transaction.id, ...data });
    } else {
      onSave(data);
    }
  };

  const filteredCategories = categories.filter(c => c.type === type);

  const getPaymentMethodIcon = (methodType: string) => {
    switch (methodType) {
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
          <DialogTitle>
            {isEditing ? 'Editar' : 'Nova'} {type === 'income' ? 'Receita' : 'Despesa'} Recorrente
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={type === 'income' ? 'default' : 'outline'}
                className={type === 'income' ? 'bg-success hover:bg-success/90' : ''}
                onClick={() => setType('income')}
              >
                Receita
              </Button>
              <Button
                type="button"
                variant={type === 'expense' ? 'default' : 'outline'}
                className={type === 'expense' ? 'bg-destructive hover:bg-destructive/90' : ''}
                onClick={() => setType('expense')}
              >
                Despesa
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === 'income' ? 'Ex: Salário' : 'Ex: Aluguel'}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Valor</Label>
              <Input
                id="amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="R$ 3.000"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Frequência</Label>
              <Select value={frequency} onValueChange={(v) => setFrequency(v as typeof frequency)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Mensal</SelectItem>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="yearly">Anual</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {frequency === 'monthly' && (
            <div className="space-y-2">
              <Label htmlFor="dayOfMonth">Dia do mês</Label>
              <Input
                id="dayOfMonth"
                type="number"
                min="1"
                max="31"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Categoria</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {filteredCategories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Conta/Cartão</Label>
            <Select 
              value={paymentMethodId ? `${paymentMethodType}:${paymentMethodId}` : ''} 
              onValueChange={(value) => {
                if (value) {
                  const [methodType, methodId] = value.split(':');
                  setPaymentMethodType(methodType);
                  setPaymentMethodId(methodId);
                } else {
                  setPaymentMethodType('');
                  setPaymentMethodId('');
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma conta (opcional)" />
              </SelectTrigger>
              <SelectContent>
                {paymentMethods.map((method) => (
                  <SelectItem key={method.data.id} value={`${method.type}:${method.data.id}`}>
                    <div className="flex items-center">
                      {getPaymentMethodIcon(method.type)}
                      {method.data.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data Início</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(startDate, "dd/MM/yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={(d) => d && setStartDate(d)}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Data Fim (opcional)</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !endDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "dd/MM/yyyy") : "Indefinido"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={setEndDate}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={isLoading}>
              {isLoading ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
