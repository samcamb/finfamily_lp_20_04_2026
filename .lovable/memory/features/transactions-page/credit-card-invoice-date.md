---
name: Credit Card Invoice Date
description: Credit card transactions affect cash flow on invoice due date, not purchase date
type: feature
---
A coluna `transactions.invoice_date` (date) é preenchida automaticamente por trigger `trg_set_invoice_date` (função `calculate_invoice_date`).

Regra: para `payment_method_type='credit_card'`, se `EXTRACT(DAY FROM date) >= closing_day` do cartão, `invoice_date` = `due_day` do mês seguinte. Caso contrário, `due_day` do mês atual. Para outros métodos, `invoice_date = date`. **Validado**: cartão fecha 27 / vence 03 → compra 20/04 cai em 03/04, compra 28/04 cai em 03/05.

**Total da fatura**: `useCreditCardInvoices` e `card-limit-used` em `InvoiceDetail` somam despesas e SUBTRAEM receitas (estornos/devoluções abatem). Mesma regra na linha consolidada de `Transactions.tsx`.

**Pagamentos**: `PayInvoiceDialog` cria 1 transação na conta de origem + registro em `credit_card_invoice_payments`. Permite pagamentos parciais múltiplos — botão habilita enquanto `total - paidAmount > 0.01`. Em `InvoiceDetail`, cada pagamento tem botões editar (`EditInvoicePaymentDialog` — atualiza `amount_paid/paid_at` + lançamento espelho) e excluir (apaga payment + transação espelho via `transaction_id`).

**Invalidação de queries**: ao adicionar/editar/excluir lançamento ou pagamento dentro da fatura, `InvoiceDetail` invalida `['credit-card-invoices']`, `['transactions']`, `['account-balances']` e `['card-limit-used']`.

**Lista consolidada (`Transactions.tsx`)**: clique na linha "Fatura X - MM/AAAA" navega para `/invoices/[cardId]` (em vez de abrir o dialog de edição).

**Importador (`ImportStatementDialog`)**: detecta automaticamente "(NN/MM)" na descrição e preenche `installment_number`/`installment_total` quando IA não envia. Cada linha do JSON = 1 parcela; importador respeita `installment_number` da IA, então parcelados começam da parcela atual em diante.
