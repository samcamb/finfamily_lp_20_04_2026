import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  FileText, 
  CreditCard, 
  RefreshCw, 
  ArrowRight, 
  Check,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { format, isBefore, isToday, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

interface PendingTransaction {
  id: string;
  amount: number;
  description: string | null;
  date: string;
  is_paid: boolean;
  payment_method_type?: string | null;
  category?: {
    id: string;
    name: string;
    type: string;
    icon: string | null;
  } | null;
}

interface CreditCardInvoice {
  cardId: string;
  cardName: string;
  total: number;
  dueDate: Date;
  isOpen: boolean;
}

interface RecurringTransaction {
  id: string;
  name: string;
  amount: number;
  frequency: string;
  day_of_month: number | null;
  type: string;
}

interface DashboardBillsProps {
  pendingTransactions: PendingTransaction[];
  creditCardInvoices: CreditCardInvoice[];
  recurringTransactions: RecurringTransaction[];
}

export function DashboardBills({
  pendingTransactions,
  creditCardInvoices,
  recurringTransactions,
}: DashboardBillsProps) {
  const queryClient = useQueryClient();
  const [markingPaid, setMarkingPaid] = useState<string | null>(null);

  // Filter pending transactions that are NOT credit card transactions
  const billsPending = pendingTransactions.filter(
    t => t.payment_method_type !== 'credit_card' && t.category?.type === 'expense'
  );

  const totalBills = billsPending.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalInvoices = creditCardInvoices.reduce((sum, inv) => sum + inv.total, 0);

  const handleMarkAsPaid = async (transactionId: string) => {
    setMarkingPaid(transactionId);
    try {
      const { error } = await supabase
        .from('transactions')
        .update({ is_paid: true })
        .eq('id', transactionId);

      if (error) throw error;

      toast.success('Conta marcada como paga!');
      queryClient.invalidateQueries({ queryKey: ['pending-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    } catch (error) {
      toast.error('Erro ao marcar como paga');
    } finally {
      setMarkingPaid(null);
    }
  };

  const getDueDateBadge = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isBefore(date, today)) {
      return <Badge variant="destructive">Vencida</Badge>;
    }
    if (isToday(date)) {
      return <Badge className="bg-warning text-warning-foreground">Hoje</Badge>;
    }
    if (isBefore(date, addDays(today, 7))) {
      return <Badge className="bg-warning/80 text-warning-foreground">Em breve</Badge>;
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning/10">
                <FileText className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Boletos / Contas</p>
                <p className="text-2xl font-bold">R$ {totalBills.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">{billsPending.length} pendentes</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
                <CreditCard className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Faturas de Cartão</p>
                <p className="text-2xl font-bold">R$ {totalInvoices.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">{creditCardInvoices.length} cartões</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending Bills (Non-Credit Card) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-5 w-5" />
              Boletos e Contas a Pagar
            </CardTitle>
            <Badge variant="outline">{billsPending.length}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {billsPending.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Check className="h-12 w-12 text-success mb-2" />
              <p className="text-muted-foreground">Nenhuma conta pendente!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {billsPending.map((t) => (
                <div 
                  key={t.id} 
                  className="flex items-center justify-between py-3 px-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={false}
                      disabled={markingPaid === t.id}
                      onCheckedChange={() => handleMarkAsPaid(t.id)}
                    />
                    <div>
                      <p className="font-medium">{t.description || t.category?.name || 'Conta'}</p>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(t.date), "dd 'de' MMMM", { locale: ptBR })}
                        {getDueDateBadge(t.date)}
                      </div>
                    </div>
                  </div>
                  <span className="font-semibold text-destructive">
                    R$ {Number(t.amount).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Credit Card Invoices */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-5 w-5" />
              Faturas de Cartão de Crédito
            </CardTitle>
            <Button variant="outline" size="sm" asChild>
              <Link to="/invoices">
                Ver detalhes
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {creditCardInvoices.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nenhum cartão de crédito cadastrado.
            </p>
          ) : (
            <div className="space-y-3">
              {creditCardInvoices.map((invoice) => (
                <div 
                  key={invoice.cardId}
                  className="flex items-center justify-between py-3 px-3 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">{invoice.cardName}</p>
                      <p className="text-sm text-muted-foreground">
                        Vence em {format(invoice.dueDate, "dd 'de' MMMM", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-destructive">
                      R$ {invoice.total.toFixed(2)}
                    </p>
                    {invoice.isOpen && (
                      <Badge variant="secondary" className="text-xs">Aberta</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recurring Expenses */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="h-5 w-5" />
              Despesas Recorrentes
            </CardTitle>
            <Button variant="outline" size="sm" asChild>
              <Link to="/forecast">
                Ver previsão
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {recurringTransactions.filter(r => r.type === 'expense').length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nenhuma despesa recorrente cadastrada.
            </p>
          ) : (
            <div className="space-y-3">
              {recurringTransactions
                .filter(r => r.type === 'expense')
                .slice(0, 5)
                .map((recurring) => (
                  <div 
                    key={recurring.id}
                    className="flex items-center justify-between py-2 border-b last:border-0"
                  >
                    <div>
                      <p className="font-medium">{recurring.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {recurring.frequency === 'monthly' && `Dia ${recurring.day_of_month}`}
                        {recurring.frequency === 'weekly' && 'Semanal'}
                        {recurring.frequency === 'yearly' && 'Anual'}
                      </p>
                    </div>
                    <span className="font-semibold">
                      R$ {Number(recurring.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
