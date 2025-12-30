import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  FileText, 
  CreditCard, 
  RefreshCw, 
  ArrowRight, 
  Check,
  Calendar,
  User,
  Wallet
} from 'lucide-react';
import { format, isBefore, isToday, addDays, isWithinInterval, parseISO, setDate } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Member } from '@/hooks/useMembers';
import { CreditCardInvoice } from '@/hooks/useCreditCardInvoices';

interface PendingTransaction {
  id: string;
  amount: number;
  description: string | null;
  date: string;
  is_paid: boolean;
  payment_method_type?: string | null;
  created_by_profile_id?: string | null;
  category?: {
    id: string;
    name: string;
    type: string;
    icon: string | null;
  } | null;
}

interface RecurringTransaction {
  id: string;
  name: string;
  amount: number;
  frequency: string;
  day_of_month: number | null;
  type: string;
  created_by?: string | null;
  is_active?: boolean;
}

interface DashboardBillsProps {
  pendingTransactions: PendingTransaction[];
  creditCardInvoices: CreditCardInvoice[];
  recurringTransactions: RecurringTransaction[];
  members: Member[];
  startDate?: string;
  endDate?: string;
}

const roleLabels: Record<string, string> = {
  admin: 'Administrador',
  parent: 'Responsável',
  member: 'Membro',
  child: 'Filho(a)',
};

export function DashboardBills({
  pendingTransactions,
  creditCardInvoices,
  recurringTransactions,
  members,
  startDate,
  endDate,
}: DashboardBillsProps) {
  const queryClient = useQueryClient();
  const [markingPaid, setMarkingPaid] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');

  const selectedMember = members.find(m => m.id === selectedMemberId);

  // 1. FILTRA BOLETOS (Lógica mantida)
  const billsPending = useMemo(() => {
    let bills = pendingTransactions.filter(
      t => t.payment_method_type !== 'credit_card' && t.category?.type === 'expense'
    );
    
    if (startDate && endDate) {
      const start = parseISO(startDate);
      const end = parseISO(endDate);
      bills = bills.filter(t => {
        const date = parseISO(t.date);
        return isWithinInterval(date, { start, end });
      });
    }
    
    if (selectedMemberId !== 'all') {
      bills = bills.filter(t => t.created_by_profile_id === selectedMemberId);
    }
    
    return bills;
  }, [pendingTransactions, selectedMemberId, startDate, endDate]);

  // 2. FILTRA FATURAS DE CARTÃO (NOVA LÓGICA PROPORCIONAL)
  const filteredInvoices = useMemo(() => {
    // Se for "Todos", retorna as faturas cheias
    if (selectedMemberId === 'all') return creditCardInvoices;

    // Se for membro específico, recalcula o total da fatura somando só as compras dele
    return creditCardInvoices.map(invoice => {
      const memberTransactions = invoice.transactions.filter(
        t => t.created_by_profile_id === selectedMemberId
      );
      
      const memberTotal = memberTransactions.reduce((sum, t) => sum + Number(t.amount), 0);

      // Retorna uma versão "fictícia" da fatura só com a parte desse membro
      return {
        ...invoice,
        total: memberTotal,
        transactions: memberTransactions
      };
    }).filter(inv => inv.total > 0); // Remove faturas onde o membro não gastou nada
  }, [creditCardInvoices, selectedMemberId]);

  // 3. FILTRA RECORRÊNCIA
  const filteredRecurring = useMemo(() => {
    let recurring = recurringTransactions.filter(r => r.type === 'expense');
    
    if (selectedMemberId !== 'all') {
      recurring = recurring.filter(r => r.created_by === selectedMemberId);
    }
    
    return recurring;
  }, [recurringTransactions, selectedMemberId]);

  // TOTAIS
  const totalBills = billsPending.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalInvoices = filteredInvoices.reduce((sum, inv) => sum + inv.total, 0);
  const totalComprometido = totalBills + totalInvoices;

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

  const getMemberName = (profileId: string | null | undefined) => {
    if (!profileId) return null;
    return members.find(m => m.id === profileId);
  };

  return (
    <div className="space-y-6">
      
      {/* 1. CARD DESTAQUE: TOTAL COMPROMETIDO */}
      <Card className="bg-primary text-primary-foreground border-none">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-foreground/20">
                <Wallet className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <p className="text-primary-foreground/80 text-sm font-medium">
                  {selectedMemberId === 'all' 
                    ? "Total Comprometido (Família)" 
                    : `Total Comprometido (${selectedMember?.first_name})`}
                </p>
                <h2 className="text-3xl font-bold mt-1">R$ {totalComprometido.toFixed(2)}</h2>
                <p className="text-xs text-primary-foreground/60">Boletos + Faturas de Cartão (Proporcional)</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. FILTRO DE MEMBROS */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <User className="h-5 w-5 text-muted-foreground" />
            <Select value={selectedMemberId} onValueChange={setSelectedMemberId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Selecione um membro" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os membros</SelectItem>
                {members.map(member => (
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
            {selectedMember && (
              <Badge variant="outline">{roleLabels[selectedMember.role || 'member']}</Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. RESUMO DIVIDIDO */}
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
                <p className="text-sm text-muted-foreground">
                  {selectedMemberId === 'all' ? "Faturas Cheias" : "Fatura Proporcional"}
                </p>
                <p className="text-2xl font-bold">R$ {totalInvoices.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">{filteredInvoices.length} cartões</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 4. LISTA DE BOLETOS */}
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
              {billsPending.map((t) => {
                const member = getMemberName(t.created_by_profile_id);
                return (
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
                      {selectedMemberId === 'all' && member && (
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={member.avatar_url || undefined} />
                          <AvatarFallback className="text-xs">
                            {member.first_name?.charAt(0) || '?'}
                          </AvatarFallback>
                        </Avatar>
                      )}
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
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5. LISTA DE FATURAS (AGORA FILTRADA) */}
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
          {filteredInvoices.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              {selectedMemberId === 'all' 
                ? "Nenhuma fatura encontrada." 
                : "Este membro não possui gastos nos cartões neste mês."}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredInvoices.map((invoice) => (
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

      {/* 6. RECORRÊNCIA */}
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
          {filteredRecurring.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nenhuma despesa recorrente.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredRecurring.slice(0, 5).map((recurring) => (
                <div 
                  key={recurring.id}
                  className="flex items-center justify-between py-2 border-b last:border-0"
                >
                  <div>
                    <p className="font-medium">{recurring.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {recurring.frequency === 'monthly' && `Dia ${recurring.day_of_month}`}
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
