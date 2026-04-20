import { useState } from 'react';
import { useCreditCardInvoices } from '@/hooks/useCreditCardInvoices';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronLeft, ChevronRight, CreditCard, Calendar, Clock, CheckCircle2, Plus, Banknote } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatBRL } from '@/lib/currency';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { PayInvoiceDialog } from './PayInvoiceDialog';
import { TransactionDialog } from '@/components/transactions/TransactionDialog';
import { useCategories } from '@/hooks/useCategories';

interface PayingInvoice {
  cardId: string;
  cardName: string;
  total: number;
  periodLabel: string;
  periodStart?: string;
  periodEnd?: string;
  invoiceMonth?: string;
  paidAmount?: number;
}

interface AddingPurchase {
  cardId: string;
  cardName: string;
}

export function CreditCardInvoices() {
  const [monthOffset, setMonthOffset] = useState(0);
  const { invoices, isLoading } = useCreditCardInvoices(monthOffset);
  const [payingInvoice, setPayingInvoice] = useState<PayingInvoice | null>(null);
  const [addingPurchase, setAddingPurchase] = useState<AddingPurchase | null>(null);
  const { categories } = useCategories();

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <Card key={i}>
            <div className="p-4">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32 mt-2" />
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (invoices.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <CreditCard className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Nenhum cartão de crédito cadastrado</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Month Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setMonthOffset(prev => prev - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="font-medium">
          {format(new Date(new Date().setMonth(new Date().getMonth() + monthOffset)), 'MMMM yyyy', { locale: ptBR })}
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setMonthOffset(prev => prev + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Invoice Cards */}
      <Accordion type="single" collapsible className="space-y-4">
        {invoices.map((invoice) => (
          <AccordionItem key={invoice.cardId} value={invoice.cardId} className="border rounded-xl bg-card">
            <AccordionTrigger className="px-4 py-3 hover:no-underline">
              <div className="flex flex-1 items-center justify-between pr-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <CreditCard className="h-5 w-5 text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold">{invoice.cardName}</p>
                    <p className="text-sm text-muted-foreground capitalize">
                      Fatura de {invoice.period.label}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {(() => {
                    const isPaid = invoice.isPaid;
                    const isPartial = !isPaid && invoice.paidAmount > 0;
                    const statusLabel = isPaid ? 'Paga' : isPartial ? 'Parcial' : invoice.isOpen ? 'Aberta' : 'Fechada';
                    const statusVariant = isPaid ? 'default' : isPartial ? 'secondary' : invoice.isOpen ? 'secondary' : 'destructive';
                    return (
                      <Badge variant={statusVariant as any} className={isPaid ? 'bg-success text-success-foreground' : ''}>
                        {statusLabel}
                      </Badge>
                    );
                  })()}
                  <span className="text-lg font-bold text-destructive">
                    {formatBRL(invoice.total)}
                  </span>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4">
              <div className="space-y-4">
                {/* Invoice Info */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>Fecha dia {invoice.closingDay}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>Vence dia {format(invoice.dueDate, 'dd/MM')}</span>
                  </div>
                </div>

                {/* Transactions */}
                {invoice.transactions.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-muted-foreground">
                      {invoice.transactions.length} transações
                    </p>
                    <div className="divide-y rounded-lg border">
                      {invoice.transactions.map((t) => (
                        <div key={t.id} className="flex items-center justify-between p-3">
                          <div className="flex items-center gap-2">
                            <span>{t.description || 'Sem descrição'}</span>
                            {t.installment_total && t.installment_total > 1 && (
                              <Badge variant="outline" className="text-xs">
                                {t.installment_number}/{t.installment_total}
                              </Badge>
                            )}
                            {t.is_paid && (
                              <CheckCircle2 className="h-4 w-4 text-success" />
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground">
                              {format(new Date(t.date + 'T00:00:00'), 'dd/MM')}
                            </span>
                            <span className="font-medium text-destructive">
                              {formatBRL(Number(t.amount))}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-4">
                    Nenhuma transação nesta fatura
                  </p>
                )}

                {/* Payment History */}
                {invoice.payments.length > 0 && (
                  <div className="rounded-lg border bg-success/5 p-3 space-y-1.5">
                    <p className="text-xs font-medium text-success">
                      {invoice.isPaid ? '✓ Fatura paga' : `Pago parcialmente: ${formatBRL(invoice.paidAmount)} de ${formatBRL(invoice.total)}`}
                    </p>
                    {invoice.payments.map(p => (
                      <p key={p.id} className="text-xs text-muted-foreground">
                        {formatBRL(p.amount)} em {format(new Date(p.paid_at), 'dd/MM/yyyy')} via {p.source_name}
                      </p>
                    ))}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2">
                  {(() => {
                    const remaining = Math.max(0, invoice.total - invoice.paidAmount);
                    const canPay = invoice.total > 0 && remaining > 0.01;
                    return (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => setAddingPurchase({
                            cardId: invoice.cardId,
                            cardName: invoice.cardName,
                          })}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Nova Compra
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => setPayingInvoice({
                            cardId: invoice.cardId,
                            cardName: invoice.cardName,
                            total: invoice.total,
                            periodLabel: invoice.period.label,
                            periodStart: format(invoice.period.start, 'yyyy-MM-dd'),
                            periodEnd: format(invoice.period.end, 'yyyy-MM-dd'),
                            invoiceMonth: invoice.invoiceMonth,
                            paidAmount: invoice.paidAmount,
                          })}
                          disabled={!canPay}
                        >
                          <Banknote className="h-4 w-4 mr-2" />
                          {invoice.isPaid ? 'Fatura Paga' : invoice.paidAmount > 0 ? 'Pagar Restante' : 'Pagar Fatura'}
                        </Button>
                      </>
                    );
                  })()}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      {/* Pay Invoice Dialog */}
      <PayInvoiceDialog
        open={!!payingInvoice}
        onOpenChange={(open) => !open && setPayingInvoice(null)}
        invoice={payingInvoice}
      />

      {/* Add Purchase Dialog - reuses TransactionDialog */}
      {addingPurchase && (
        <TransactionDialog
          open={!!addingPurchase}
          onOpenChange={(open) => !open && setAddingPurchase(null)}
          categories={categories}
          preselectedPaymentMethod={{
            type: 'credit_card',
            id: addingPurchase.cardId,
          }}
        />
      )}
    </div>
  );
}
