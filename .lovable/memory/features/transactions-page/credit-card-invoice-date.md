---
name: Credit Card Invoice Date
description: Credit card transactions affect cash flow on invoice due date, not purchase date
type: feature
---
A coluna `transactions.invoice_date` (date) é preenchida automaticamente por trigger `trg_set_invoice_date` (função `calculate_invoice_date`).

Regra: para `payment_method_type='credit_card'`, se `EXTRACT(DAY FROM date) >= closing_day` do cartão, `invoice_date` = `due_day` do mês seguinte. Caso contrário, `due_day` do mês atual. Para outros métodos, `invoice_date = date`.

Implicações:
- `useTransactions` filtra por `invoice_date` (não por `date`) — Lançamentos, Relatórios, Budgets refletem mês de desembolso.
- Página `/invoices` continua filtrando por `date` real (período da fatura, detalhamento).
- `Transactions.tsx` consolida transações de cartão por (cardId + invoice_date) em um único item virtual com `id='invoice-…'` e flag `isInvoiceConsolidated=true`.
- `TransactionList` oculta thumbs `is_paid` e dropdown editar/excluir para consolidados; oculta apenas thumbs para itens individuais de cartão.
- `TransactionDialog` oculta o bloco "Status" quando `payment_method_id` é cartão; submit força `is_paid=true`.
- Cartões nunca usam `is_paid=false` individualmente — desembolso é representado pela despesa única criada em `PayInvoiceDialog` na conta/carteira de origem.
- Helper TS `src/lib/invoice-utils.ts` espelha a função SQL para previews client-side.
