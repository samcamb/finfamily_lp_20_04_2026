import { useState, useEffect } from 'react';
import { format, endOfYear, addMonths } from 'date-fns';
import { CalendarIcon, Building2, CreditCard, Wallet, Users } from 'lucide-react';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { RecurringTransaction, CreateRecurringData, UpdateRecurringData } from '@/hooks/useRecurringTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useAllPaymentMethods } from '@/hooks/usePaymentMethods';
import { useMembers } from '@/hooks/useMembers';
import { useAuth } from '@/contexts/AuthContext';

interface RecurringTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: RecurringTransaction | null;
  onSave: (data: CreateRecurringData | UpdateRecurringData, generateTransactions?: boolean, updateFuture?: boolean) => void;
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
  const { members } = useMembers();
  const { profile } = useAuth();
  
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
  const [createdBy, setCreatedBy] = useState<string>('');
  const [generateTransactions, setGenerateTransactions] = useState(true);
  const [updateFutureTransactions, setUpdateFutureTransactions] = useState(true);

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
      setCreatedBy(transaction.created_by || '');
      setGenerateTransactions(false); // Don't regenerate when editing
      setUpdateFutureTransactions(true);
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
      setCreatedBy(profile?.id || '');
      setGenerateTransactions(true);
      setUpdateFutureTransactions(true);
    }
  }, [transaction, open, defaultType, profile?.id]);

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
      created_by: createdBy || null,
    };

    if (isEditing && transaction) {
      onSave({ id: transaction.id, ...data }, false, updateFutureTransactions);
    } else {
      onSave(data, generateTransactions);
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

  const title = `${isEditing ? 'Editar' : 'Nova'} ${type === 'income' ? 'Receita' : 'Despesa'} Recorrente`;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title={title}>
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

        <div className="grid grid-cols-2 gap-3">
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
              <SelectValue placeholder="Selecione (opcional)" />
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

        <div className="space-y-2">
          <Label>Responsável</Label>
          <Select value={createdBy} onValueChange={setCreatedBy}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione o responsável" />
            </SelectTrigger>
            <SelectContent>
              {members.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={member.avatar_url || undefined} />
                      <AvatarFallback className="text-xs">
                        {member.first_name?.charAt(0) || '?'}
                      </AvatarFallback>
                    </Avatar>
                    {member.first_name || 'Sem nome'}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label>Data Início</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(startDate, "dd/MM/yy")}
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
            <Label>Data Fim</Label>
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
                  {endDate ? format(endDate, "dd/MM/yy") : "Indefinido"}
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

        {/* Options for generating transactions */}
        {!isEditing && (
          <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
            <Checkbox 
              id="generateTransactions" 
              checked={generateTransactions}
              onCheckedChange={(checked) => setGenerateTransactions(checked === true)}
            />
            <label
              htmlFor="generateTransactions"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Gerar transações até dezembro automaticamente
            </label>
          </div>
        )}

        {isEditing && (
          <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
            <Checkbox 
              id="updateFuture" 
              checked={updateFutureTransactions}
              onCheckedChange={(checked) => setUpdateFutureTransactions(checked === true)}
            />
            <label
              htmlFor="updateFuture"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Atualizar transações futuras não pagas
            </label>
          </div>
        )}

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
    </ResponsiveDialog>
  );
}
