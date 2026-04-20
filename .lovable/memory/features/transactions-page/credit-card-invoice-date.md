---
name: Credit Card Invoice Date
description: Credit card transactions affect cash flow on invoice due date, not purchase date
type: feature
---
A coluna `transactions.invoice_date` (date) é preenchida automaticamente por trigger `trg_set_invoice_date` (função `calculate_invoice_date`).

**Regra (referência = dia de fechamento):**
- Compra com `dia <= closing_day` → entra na fatura que **fecha nesse mês**.
- Compra com `dia > closing_day` → entra na fatura que fecha no **mês seguinte** (cliente ganha prazo extra).

**Mês de vencimento:**
- Se `due_day < closing_day` (ex: Itaú fecha 27 vence 03) → vence no mês **seguinte** ao mês de fechamento.
- Se `due_day >= closing_day` (ex: fecha 05 vence 15) → vence no **mesmo** mês do fechamento.

**Validação:**
| Cartão | Compra | Fecha em | Vence em |
|---|---|---|---|
| 27/03 | 20/04 | 27/04 | 03/05 |
| 27/03 | 27/04 | 27/04 | 03/05 |
| 27/03 | 28/04 | 27/05 | 03/06 |
| 27/03 | 03/05 | 27/05 | 03/06 |
| 05/15 | 03/04 | 05/04 | 15/04 |
| 05/15 | 06/04 | 05/05 | 15/05 |

A regra está espelhada em `src/lib/invoice-utils.ts` (frontend) e na função SQL `public.calculate_invoice_date` (banco). Trigger `on_credit_card_days_change` recalcula `invoice_date` de todas as transações do cartão quando `closing_day`/`due_day` mudam, via `recalculate_card_invoices(card_id)`.

**Total da fatura**: `useCreditCardInvoices` e `card-limit-used` em `InvoiceDetail` somam despesas e SUBTRAEM receitas (estornos/devoluções abatem). Mesma regra na linha consolidada de `Transactions.tsx`. `useCreditCardInvoices` expõe `remaining = total - paidAmount` para a lista virtual ocultar faturas quitadas.

**Estornos no detalhamento**: linhas com `category.type='income'` aparecem em verde (`text-success`) com sinal `−` e badge "Estorno", indicando que abatem da fatura.

**Pagamentos**: `PayInvoiceDialog` cria 1 transação na conta de origem + registro em `credit_card_invoice_payments`. Permite pagamentos parciais múltiplos — botão habilita enquanto `total - paidAmount > 0.01`. Em `InvoiceDetail`, cada pagamento tem botões editar (`EditInvoicePaymentDialog` — atualiza `amount_paid/paid_at` + lançamento espelho) e excluir (apaga payment + transação espelho via `transaction_id`).

**Invalidação de queries**: ao adicionar/editar/excluir lançamento ou pagamento dentro da fatura, `InvoiceDetail` invalida `['credit-card-invoices']`, `['transactions']`, `['account-balances']`, `['card-limit-used']` e `['all-transactions']`.

**Lista consolidada (`Transactions.tsx`)**: clique na linha "Fatura X - MM/AAAA" navega para `/invoices/[cardId]`. A linha mostra total restante e some quando `remaining <= 0.01`.

**Importador (`ImportStatementDialog`)**: aceita `installment_current` e `installment_total` no JSON do Gemini. Se ambos vierem e `current < total`, gera `total - current + 1` parcelas começando da parcela atual com mesmo `installment_group_id`. Fallback: regex "(NN/MM)" extraído de `description`.
