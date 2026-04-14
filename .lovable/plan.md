

# Plano: Saldos Dinâmicos, Criador nos Lançamentos, e Filtros nos Relatórios

## Problema Central

Os saldos das contas bancárias/carteiras são estáticos (vêm do campo `balance` da tabela). Quando o usuário cria, edita ou troca o método de pagamento de uma transação, o saldo não se altera. O sistema precisa calcular saldos dinamicamente a partir das transações.

Além disso: lançamentos do webhook não mostram quem criou, e a página de Relatórios não tem filtros.

---

## 1. Saldos Dinâmicos no Dashboard

**Arquivo:** `src/pages/Dashboard.tsx`

Ao invés de usar `acc.balance` diretamente, calcular o saldo de cada conta/carteira assim:

```
Saldo real = balance_inicial (campo balance da tabela) 
           + soma(transações income pagas dessa conta) 
           - soma(transações expense pagas dessa conta)
```

Buscar todas as transações `is_paid = true` agrupadas por `payment_method_id` e computar o saldo dinâmico. Isso resolve o problema de trocar o tipo de conta e o saldo não mudar.

Criar um hook `useAccountBalances.ts` que:
- Busca todas as transações pagas do household (sem filtro de data)
- Agrupa por `payment_method_id`
- Calcula income - expense por conta
- Retorna um mapa `{ [accountId]: calculatedBalance }`

O Dashboard usa esse mapa para exibir saldos reais.

---

## 2. Mostrar Criador nas Listas

**Arquivos:** `src/components/transactions/TransactionList.tsx`, `src/pages/InvoiceDetail.tsx`

- Na `TransactionList`, exibir o `profile.first_name` ao lado da descrição (badge sutil ou texto pequeno), para saber se foi Samuel ou Priscila
- Na `InvoiceDetail`, fazer o mesmo para cada lançamento da fatura (já temos `created_by_profile_id` na query)
- Na InvoiceDetail, fazer join com profiles para buscar o nome

---

## 3. Filtros na Página de Relatórios

**Arquivo:** `src/pages/Reports.tsx`

Adicionar os mesmos filtros da página de Lançamentos:
- Filtro por membro (quem criou)
- Filtro por categoria
- Filtro por conta/cartão
- Campo de busca

Reutilizar o componente `TransactionFilters` existente, passando os dados do `useMembers`, `useCategories`, `useAllPaymentMethods`. Aplicar os filtros nas transações antes de passar para os gráficos.

---

## Arquivos alterados

| Arquivo | Ação |
|---------|------|
| `src/hooks/useAccountBalances.ts` | **Novo** — calcula saldos dinâmicos |
| `src/pages/Dashboard.tsx` | Usar saldos dinâmicos |
| `src/components/transactions/TransactionList.tsx` | Mostrar nome do criador |
| `src/pages/InvoiceDetail.tsx` | Mostrar nome do criador + join profiles |
| `src/pages/Reports.tsx` | Adicionar filtros (membro, categoria, conta, busca) |

## O que NÃO muda

- Nenhuma tabela no banco
- Nenhuma edge function
- Nenhum hook existente (apenas novo hook)

