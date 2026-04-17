

# Revisão completa do dia + plano consolidado

## ✅ O que foi entregue hoje (e está no sistema)

| Item planejado | Status | Onde está |
|---|---|---|
| Cartões no menu lateral + página por cartão | ✅ feito | `AppSidebar`, `/invoices/:cardId` (`InvoiceDetail.tsx`) |
| Categorias aparecerem ao lançar com cartão | ✅ feito | `TransactionDialog.tsx` |
| Edição inline de categoria em Lançamentos | ✅ feito | `InlineCategorySelect.tsx` em `TransactionList.tsx` |
| Editar / duplicar / excluir lançamentos | ✅ feito | `TransactionList.tsx` |
| Edição inline de categoria nos itens da fatura | ✅ feito | `InvoiceDetail.tsx` |
| Página "Controle de Milhas" (em desenvolvimento, plano Private) | ✅ feito | `Milhas.tsx` |
| Renomear planos: Free / Essential / Direct / Private | ✅ feito | `plan-tiers` |
| Metas só no plano Direct | ✅ feito | `Goals.tsx` |
| Importação em massa (texto / PDF / JSON) | ✅ feito | `ImportStatementDialog`, edge `import-statement` |
| Hotfix auth do importador (`verify_jwt=false` + token explícito) | ✅ feito | `config.toml`, `ImportStatementDialog` |

## ❌ O que ficou pendente / quebrado e precisa ser fechado agora

Confirmei lendo o código que os 3 problemas do print ainda estão presentes:

### 1. `PayInvoiceDialog` mostra saldo inicial, não o real
Linha 180: `R$ ${Number(source.balance || 0).toFixed(2)}` — usa o `balance` cadastrado, ignora todas as transações. Por isso aparece "R$ 1000,00" mesmo com várias entradas.

### 2. Status "Paga" nunca é atingido (pelo critério atual)
Em `CreditCardInvoices` (linha 109/179) e `InvoiceDetail` (linha 122/210):
```
allPaid = transactions.every(t => t.is_paid)
```
Como hoje toda transação de cartão entra com `is_paid = true`, a fatura aparece "PAGA" desde a 1ª compra → botão "Pagar Fatura" fica bloqueado e a UI não reflete pagamento real.

### 3. Limite do cartão sempre zero
`InvoiceDetail` linha 64: query filtra `is_paid = false` — como tudo entra `true`, `usedAmount` é 0 e a barra de limite nunca enche/esvazia.

### 4. Não existe rastreio de "fatura paga"
Pagar a fatura cria apenas um expense na conta de origem, mas nada marca a fatura como liquidada. Após pagar, nada muda visualmente.

## 🔧 Plano final (hotfix coeso)

### Migração de schema
Nova tabela `credit_card_invoice_payments`:
- `id`, `card_id`, `invoice_month` (DATE = 1º dia do mês de vencimento), `amount_paid`, `paid_at`, `source_payment_method_id`, `source_payment_method_type`, `transaction_id`, `household_id`, `created_by_profile_id`
- RLS por `household_id`
- Índice `(card_id, invoice_month)`

### `useCreditCardInvoices.ts`
- Buscar pagamentos do mês de vencimento.
- Expor: `paidAmount`, `isPaid` (`paidAmount >= total`), `payments: [{ amount, paid_at, source_name }]`.

### `PayInvoiceDialog.tsx`
- Importar `useAccountBalances` e mostrar saldo real: `Number(source.balance) + (balanceMap[source.id] || 0)`.
- Após inserir o expense, gravar registro em `credit_card_invoice_payments` com referência ao mês da fatura e ao `transaction_id` retornado.
- Aceitar pagamento parcial (sem desabilitar; só avisa quando < total).
- Invalidar: `transactions`, `account-balances`, `credit-card-invoices`, `card-limit-used`.

### `CreditCardInvoices.tsx` e `InvoiceDetail.tsx`
- Substituir todos os `transactions.every(t => t.is_paid)` por `invoice.isPaid` (vem do hook).
- Mostrar bloco "Pago em DD/MM/YYYY via [Conta]" quando `isPaid=true` (lista de `payments`).
- Em pagamento parcial, mostrar "Pago R$ X de R$ Y".

### Limite do cartão (`InvoiceDetail`)
- Trocar a query `card-limit-used`: somar transações do cartão agrupadas por `invoice_date` (mês), descontar `amount_paid` da nova tabela. Resultado = limite efetivamente em uso.

### O que NÃO muda
- Trigger `set_invoice_date`, `calculate_invoice_date`.
- Comportamento do `n8n-transaction-handler`.
- Fluxo de Lançamentos / Transferências / Importação em massa.
- RLS das demais tabelas.

## 🎯 Resultado esperado

- Select "Conta de Origem" no Pagar Fatura mostra saldo real (igual Dashboard).
- Após pagar, badge muda pra "PAGA", botão fica desabilitado, aparece "Pago em 16/04/2026 via Itau Samuel".
- Limite do cartão: cresce a cada compra, volta ao pagar a fatura (parcial ou total).
- `/invoices` e `/invoices/:cardId` mostram dados consistentes em todo lugar.

