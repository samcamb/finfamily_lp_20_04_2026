---
name: Credit Card Invoice Date
description: Credit card transactions affect cash flow on invoice due date, not purchase date
type: feature
---
A coluna `transactions.invoice_date` (date) é preenchida automaticamente por trigger `trg_set_invoice_date` (função `calculate_invoice_date`).

Regra: para `payment_method_type='credit_card'`, se `EXTRACT(DAY FROM date) >= closing_day` do cartão, `invoice_date` = `due_day` do mês seguinte. Caso contrário, `due_day` do mês atual. Para outros métodos, `invoice_date = date`.

Recálculo dinâmico: trigger `trg_recalc_card_invoices` em `credit_cards` AFTER UPDATE OF closing_day, due_day chama `recalculate_card_invoices(card_id)` que reaplica `calculate_invoice_date` em todas as transações daquele cartão. Suporta 200+ cartões diferentes sem lógica no client.

Implicações:
- `useTransactions` filtra por `invoice_date` (não por `date`) — Lançamentos, Relatórios, Budgets refletem mês de desembolso.
- `useCreditCardInvoices` agrupa por `invoice_date` (mês de vencimento). `period.label` = mês/ano do vencimento; `period.start/end` = range real de `date` da fatura (calculado de trás pra frente para o `PayInvoiceDialog`).
- `Transactions.tsx` consolida transações de cartão por (cardId + invoice_date) em um único item virtual com `id='invoice-…'` e flag `isInvoiceConsolidated=true`.
- `TransactionList` oculta thumbs `is_paid` e dropdown editar/excluir para consolidados; oculta apenas thumbs para itens individuais de cartão. Datas formatadas com `+ 'T00:00:00'` para evitar shift de timezone.
- `TransactionDialog` mostra preview "Entrará na fatura de {mês}, vencimento {dd/MM/yyyy}" quando cartão é selecionado (via `calculateInvoiceDate` em `src/lib/invoice-utils.ts`). Bloco "Status" oculto e submit força `is_paid=true`.
- Cartões nunca usam `is_paid=false` individualmente — desembolso é representado pela despesa única criada em `PayInvoiceDialog` na conta/carteira de origem.
- `n8n-transaction-handler` envia apenas `date` + `payment_method_id` — banco resolve `invoice_date` via trigger. Para cartão, força `is_paid=true` e retorna `invoiceDate` no response.
