import { useState } from 'react';
import { useCreditCardInvoices } from '@/hooks/useCreditCardInvoices';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronLeft, ChevronRight, CreditCard, Calendar, Clock, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

export function CreditCardInvoices() {
  const [monthOffset, setMonthOffset] = useState(0);
  const { invoices, isLoading } = useCreditCardInvoices(monthOffset);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-20 w-full" />
            </CardContent>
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
                  <Badge variant={invoice.isOpen ? 'default' : 'secondary'}>
                    {invoice.isOpen ? 'Aberta' : 'Fechada'}
                  </Badge>
                  <span className="text-lg font-bold text-destructive">
                    R$ {invoice.total.toFixed(2)}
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
                              {format(new Date(t.date), 'dd/MM')}
                            </span>
                            <span className="font-medium text-destructive">
                              R$ {Number(t.amount).toFixed(2)}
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
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}