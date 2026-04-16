import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useCreditCardInvoices } from '@/hooks/useCreditCardInvoices';
import { useCreditCards } from '@/hooks/usePaymentMethods';
import { PayInvoiceDialog } from '@/components/invoices/PayInvoiceDialog';
import { TransactionDialog } from '@/components/transactions/TransactionDialog';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Calendar,
  Clock,
  ArrowLeft,
  Plus,
  Banknote,
  CheckCircle2,
} from 'lucide-react';

export default function InvoiceDetail() {
  const { cardId } = useParams<{ cardId: string }>();
  const navigate = useNavigate();
  const [monthOffset, setMonthOffset] = useState(0);
  const { invoices, isLoading } = useCreditCardInvoices(monthOffset);
  const { cards } = useCreditCards();

  const [payingInvoice, setPayingInvoice] = useState<{
    cardId: string;
    cardName: string;
    total: number;
    periodLabel: string;
    periodStart?: string;
    periodEnd?: string;
  } | null>(null);
  const [addingPurchase, setAddingPurchase] = useState(false);

  const card = cards.find(c => c.id === cardId);
  const invoice = invoices.find(inv => inv.cardId === cardId);

  const monthLabel = invoice?.period.label || format(
    new Date(new Date().setMonth(new Date().getMonth() + monthOffset)),
    'MMMM yyyy',
    { locale: ptBR }
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3 flex-1">
            <div className="h-10 w-10 rounded-full bg-warning/10 flex items-center justify-center">
              <CreditCard className="h-5 w-5 text-warning" />
            </div>
            <div>
              <h1 className="text-xl font-bold">{card?.name || 'Cartão'}</h1>
              {card?.bank && <p className="text-sm text-muted-foreground">{card.bank}</p>}
            </div>
          </div>
          {invoice && (() => {
            const allPaid = invoice.transactions.length > 0 && invoice.transactions.every(t => t.is_paid);
            const statusLabel = allPaid ? 'PAGA' : invoice.isOpen ? 'ABERTA' : 'FECHADA';
            const statusVariant = allPaid ? 'default' : invoice.isOpen ? 'secondary' : 'destructive';
            return (
              <Badge variant={statusVariant as any} className={`text-xs ${allPaid ? 'bg-success text-success-foreground' : ''}`}>
                {statusLabel}
              </Badge>
            );
          })()}
        </div>

        {/* Month Navigation */}
        <div className="flex items-center justify-between">
          <Button variant="outline" size="icon" onClick={() => setMonthOffset(prev => prev - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-medium capitalize">{monthLabel}</span>
          <Button variant="outline" size="icon" onClick={() => setMonthOffset(prev => prev + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {isLoading ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Carregando...</CardContent></Card>
        ) : !invoice ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Nenhuma fatura encontrada</CardContent></Card>
        ) : (
          <>
            {/* Info Boxes */}
            <div className="grid grid-cols-2 gap-3">
              <Card className="p-0">
                <CardContent className="p-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
                    <Calendar className="h-3.5 w-3.5" />
                    <span className="text-xs">Fechamento</span>
                  </div>
                  <p className="font-semibold">Dia {invoice.closingDay}</p>
                </CardContent>
              </Card>
              <Card className="p-0">
                <CardContent className="p-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span className="text-xs">Vencimento</span>
                  </div>
                  <p className="font-semibold">{format(invoice.dueDate, 'dd/MM/yyyy')}</p>
                </CardContent>
              </Card>
            </div>

            {/* Total + Actions */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Valor da Fatura</p>
                    <p className="text-2xl font-bold text-destructive">
                      R$ {invoice.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {(() => {
                      const allPaid = invoice.transactions.length > 0 && invoice.transactions.every(t => t.is_paid);
                      return (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAddingPurchase(true)}
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Nova Compra
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setPayingInvoice({
                              cardId: invoice.cardId,
                              cardName: invoice.cardName,
                              total: invoice.total,
                              periodLabel: invoice.period.label,
                              periodStart: format(invoice.period.start, 'yyyy-MM-dd'),
                              periodEnd: format(invoice.period.end, 'yyyy-MM-dd'),
                            })}
                            disabled={invoice.total === 0 || allPaid}
                          >
                            <Banknote className="h-4 w-4 mr-1" />
                            {allPaid ? 'Paga' : 'Pagar'}
                          </Button>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Transactions */}
            <Card>
              <CardContent className="p-0">
                <div className="p-4 border-b">
                  <p className="font-medium text-sm">{invoice.transactions.length} lançamentos</p>
                </div>
                {invoice.transactions.length > 0 ? (
                  <div className="divide-y">
                    {invoice.transactions.map((t) => (
                      <div key={t.id} className="flex items-center justify-between p-4">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                             <p className="font-medium text-sm truncate">{t.description || 'Sem descrição'}</p>
                              {t.profile?.first_name && (
                                <Badge variant="outline" className="text-[10px] font-normal px-1.5 py-0 shrink-0">
                                  {t.profile.first_name}
                                </Badge>
                              )}
                              {t.installment_total && t.installment_total > 1 && (
                                <Badge variant="outline" className="text-xs shrink-0">
                                  {t.installment_number}/{t.installment_total}
                                </Badge>
                              )}
                              {t.is_paid && <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {t.category?.name && `${t.category.name} • `}
                              {format(new Date(t.date + 'T00:00:00'), 'dd/MM')}
                            </p>
                          </div>
                        </div>
                        <span className="font-semibold text-sm text-destructive ml-3">
                          R$ {Number(t.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-8">Nenhum lançamento nesta fatura</p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <PayInvoiceDialog
        open={!!payingInvoice}
        onOpenChange={(open) => !open && setPayingInvoice(null)}
        invoice={payingInvoice}
      />

      {addingPurchase && cardId && (
        <TransactionDialog
          open={addingPurchase}
          onOpenChange={(open) => { if (!open) setAddingPurchase(false); }}
          preselectedPaymentMethod={{ type: 'credit_card', id: cardId }}
        />
      )}
    </AppLayout>
  );
}
