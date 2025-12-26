import { AppLayout } from '@/components/layout/AppLayout';
import { CreditCardInvoices } from '@/components/invoices/CreditCardInvoices';

export default function Invoices() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Faturas</h1>
          <p className="text-muted-foreground">Gerencie suas faturas de cartão de crédito</p>
        </div>

        <CreditCardInvoices />
      </div>
    </AppLayout>
  );
}