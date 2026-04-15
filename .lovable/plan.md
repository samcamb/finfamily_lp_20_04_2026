

# Plano: Corrigir Lógica de Saldos, Exclusão e Pagamento de Fatura

## Problemas Identificados

### Problema 1: Exclusão não reflete no Dashboard
Quando uma transação é excluída, o `deleteTransaction` invalida `['transactions']` mas **não** invalida `['account-balances']` nem `['credit-card-invoices']`. O Dashboard continua mostrando valores antigos.

### Problema 2: Pagamento de fatura cria lançamento DENTRO da fatura
O `PayInvoiceDialog` usa `useTransfers` que cria **2 transações**:
- Expense no banco (correto — debita o banco)
- Income no cartão de crédito (ERRADO — aparece como lançamento na fatura)

A lógica correta de cartão de crédito:
1. Ao pagar a fatura, criar **apenas 1 transação**: despesa do banco (debita a conta)
2. Marcar todas as transações daquele período do cartão como `is_paid = true`
3. **Não** criar transação no lado do cartão

### Problema 3: Dashboard não atualiza em tempo real
`useAccountBalances` nunca é invalidado por operações de transação.

---

## Correções

### 1. `src/hooks/useTransfers.ts` — Invalidar account-balances e invoices
Adicionar no `onSuccess`:
```typescript
queryClient.invalidateQueries({ queryKey: ['account-balances'] });
queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
```

### 2. `src/hooks/useTransactions.ts` — Invalidar account-balances em todas as mutations
Nos `onSuccess` de `createTransaction`, `updateTransaction` e `deleteTransaction`, adicionar:
```typescript
queryClient.invalidateQueries({ queryKey: ['account-balances'] });
queryClient.invalidateQueries({ queryKey: ['credit-card-invoices'] });
```

### 3. `src/components/invoices/PayInvoiceDialog.tsx` — Reescrever lógica de pagamento
Parar de usar `useTransfers`. Em vez disso:
1. Criar **1 transação de despesa** no banco/carteira de origem (com categoria "Pagamento Fatura", `is_transfer: false`, `is_paid: true`)
2. Fazer `UPDATE` em todas as transações da fatura (daquele cartão/período) para `is_paid = true`
3. Invalidar queries relevantes

### 4. `src/pages/InvoiceDetail.tsx` — Mostrar status pago/aberto da fatura
Verificar se todas as transações da fatura estão pagas. Mostrar badge "PAGA" quando total pago, "ABERTA" quando há pendentes, "FECHADA" quando fechada mas não paga.

### 5. `src/pages/Transactions.tsx` — Invalidar account-balances no toggle de pago
No `handleTogglePaid`, invalidar `['account-balances']`.

---

## Arquivos alterados

| Arquivo | Ação |
|---------|------|
| `src/hooks/useTransactions.ts` | Invalidar `account-balances` e `credit-card-invoices` em todas as mutations |
| `src/hooks/useTransfers.ts` | Invalidar `account-balances` e `credit-card-invoices` |
| `src/components/invoices/PayInvoiceDialog.tsx` | Reescrever: 1 transação no banco + marcar fatura como paga |
| `src/pages/InvoiceDetail.tsx` | Badge PAGA/ABERTA/FECHADA baseado no status real |
| `src/pages/Transactions.tsx` | Invalidar `account-balances` no toggle |

## O que NÃO muda
- Nenhuma tabela no banco
- Nenhuma edge function
- Nenhum hook de dados existente é removido

