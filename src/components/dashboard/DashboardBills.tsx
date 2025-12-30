// Sugestão para o topo do DashboardBills.tsx

const totalzao = totalBills + totalInvoices;

return (
  <div className="space-y-6">
    {/* Card de Destaque Unificado */}
    <Card className="bg-slate-900 text-white border-none">
      {" "}
      {/* Estilo destaque escuro */}
      <CardContent className="pt-6">
        <div className="text-center sm:text-left sm:flex sm:justify-between sm:items-center">
          <div>
            <p className="text-slate-300 text-sm">Total Comprometido</p>
            <h2 className="text-3xl font-bold mt-1">R$ {totalzao.toFixed(2)}</h2>
          </div>
          <div className="mt-4 sm:mt-0">
            <Button variant="secondary" size="sm">
              Pagar Faturas
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* ... (Resto dos cards existentes de Membros, Boletos e Cartões) ... */}
  </div>
);

import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { FileText, CreditCard, RefreshCw, ArrowRight, Check, Calendar, User } from "lucide-react";
import { format, isBefore, isToday, addDays, isWithinInterval, parseISO, setDate } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Member } from "@/hooks/useMembers";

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
  admin: "Administrador",
  parent: "Responsável",
  member: "Membro",
  child: "Filho(a)",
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
  const [selectedMemberId, setSelectedMemberId] = useState<string>("all");

  const selectedMember = members.find((m) => m.id === selectedMemberId);

  // Filter pending transactions that are NOT credit card transactions and within date range
  const billsPending = useMemo(() => {
    let bills = pendingTransactions.filter(
      (t) => t.payment_method_type !== "credit_card" && t.category?.type === "expense",
    );

    // Filter by date range if provided
    if (startDate && endDate) {
      const start = parseISO(startDate);
      const end = parseISO(endDate);
      bills = bills.filter((t) => {
        const date = parseISO(t.date);
        return isWithinInterval(date, { start, end });
      });
    }

    if (selectedMemberId !== "all") {
      bills = bills.filter((t) => t.created_by_profile_id === selectedMemberId);
    }

    return bills;
  }, [pendingTransactions, selectedMemberId, startDate, endDate]);

  // Filter recurring transactions by member and calculate next occurrence in period
  const upcomingRecurringBills = useMemo(() => {
    let recurring = recurringTransactions.filter((r) => r.type === "expense" && r.is_active !== false);

    if (selectedMemberId !== "all") {
      recurring = recurring.filter((r) => r.created_by === selectedMemberId);
    }

    // If we have a date range, calculate the recurring bills that fall within it
    if (startDate && endDate) {
      const start = parseISO(startDate);
      const end = parseISO(endDate);

      return recurring
        .map((r) => {
          // For monthly recurring, check if day_of_month falls within period
          if (r.frequency === "monthly" && r.day_of_month) {
            const nextDate = setDate(start, r.day_of_month);
            if (isWithinInterval(nextDate, { start, end })) {
              return { ...r, nextDate };
            }
          }
          return { ...r, nextDate: null };
        })
        .filter((r) => r.nextDate !== null);
    }

    return recurring.map((r) => ({ ...r, nextDate: null }));
  }, [recurringTransactions, selectedMemberId, startDate, endDate]);

  // Filter recurring transactions for display (without date calculation)
  const filteredRecurring = useMemo(() => {
    let recurring = recurringTransactions.filter((r) => r.type === "expense");

    if (selectedMemberId !== "all") {
      recurring = recurring.filter((r) => r.created_by === selectedMemberId);
    }

    return recurring;
  }, [recurringTransactions, selectedMemberId]);

  const totalBills = billsPending.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalInvoices = creditCardInvoices.reduce((sum, inv) => sum + inv.total, 0);

  const handleMarkAsPaid = async (transactionId: string) => {
    setMarkingPaid(transactionId);
    try {
      const { error } = await supabase.from("transactions").update({ is_paid: true }).eq("id", transactionId);

      if (error) throw error;

      toast.success("Conta marcada como paga!");
      queryClient.invalidateQueries({ queryKey: ["pending-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    } catch (error) {
      toast.error("Erro ao marcar como paga");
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
    return members.find((m) => m.id === profileId);
  };

  return (
    <div className="space-y-6">
      {/* Member Filter */}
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
                {members.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={member.avatar_url || undefined} />
                        <AvatarFallback className="text-xs">{member.first_name?.charAt(0) || "?"}</AvatarFallback>
                      </Avatar>
                      {member.first_name || "Sem nome"}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedMember && <Badge variant="outline">{roleLabels[selectedMember.role || "member"]}</Badge>}
          </div>
        </CardContent>
      </Card>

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
              {selectedMember && (
                <span className="text-sm font-normal text-muted-foreground">de {selectedMember.first_name}</span>
              )}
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
                      {selectedMemberId === "all" && member && (
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={member.avatar_url || undefined} />
                          <AvatarFallback className="text-xs">{member.first_name?.charAt(0) || "?"}</AvatarFallback>
                        </Avatar>
                      )}
                      <div>
                        <p className="font-medium">{t.description || t.category?.name || "Conta"}</p>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(t.date), "dd 'de' MMMM", { locale: ptBR })}
                          {selectedMemberId === "all" && member && <span>• {member.first_name}</span>}
                          {getDueDateBadge(t.date)}
                        </div>
                      </div>
                    </div>
                    <span className="font-semibold text-destructive">R$ {Number(t.amount).toFixed(2)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Credit Card Invoices - Only show when viewing all members */}
      {selectedMemberId === "all" && (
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
              <p className="text-sm text-muted-foreground text-center py-8">Nenhum cartão de crédito cadastrado.</p>
            ) : (
              <div className="space-y-3">
                {creditCardInvoices.map((invoice) => (
                  <div key={invoice.cardId} className="flex items-center justify-between py-3 px-3 border rounded-lg">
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
                      <p className="font-semibold text-destructive">R$ {invoice.total.toFixed(2)}</p>
                      {invoice.isOpen && (
                        <Badge variant="secondary" className="text-xs">
                          Aberta
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recurring Expenses */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="h-5 w-5" />
              Despesas Recorrentes
              {selectedMember && (
                <span className="text-sm font-normal text-muted-foreground">de {selectedMember.first_name}</span>
              )}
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
            <p className="text-sm text-muted-foreground text-center py-8">Nenhuma despesa recorrente cadastrada.</p>
          ) : (
            <div className="space-y-3">
              {filteredRecurring.slice(0, 5).map((recurring) => (
                <div key={recurring.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="font-medium">{recurring.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {recurring.frequency === "monthly" && `Dia ${recurring.day_of_month}`}
                      {recurring.frequency === "weekly" && "Semanal"}
                      {recurring.frequency === "yearly" && "Anual"}
                    </p>
                  </div>
                  <span className="font-semibold">R$ {Number(recurring.amount).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
