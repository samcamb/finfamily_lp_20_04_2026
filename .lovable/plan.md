

# Plano: Separar Cartão de Crédito do Fluxo de Caixa (com `invoice_date`)

## Conceito

Adicionar coluna `invoice_date` em `transactions`. Para qualquer compra com `payment_method_type='credit_card'`, calcular automaticamente `invoice_date` = data de vencimento da fatura. Para outros métodos, `invoice_date = date` (sem efeito).

A partir daí:
- **Lançamentos / Relatórios / Budgets** filtram pela `invoice_date` (impacto real no fluxo de caixa).
- **Faturas** continuam filtrando pela `date` real da compra (período da fatura).
- **Lista de Lançamentos** oculta itens individuais de cartão e mostra **um lançamento consolidado por fatura/cartão** na data de vencimento.
- **`is_paid` é ocultado** no formulário e na lista quando for cartão (gerenciado só pelo "Pagar Fatura").

## Banco de Dados

### Migration

```sql
-- 1. Coluna nova
ALTER TABLE public.transactions ADD COLUMN invoice_date date;

-- 2. Função que calcula invoice_date baseado em closing_day/due_day
CREATE OR REPLACE FUNCTION public.calculate_invoice_date(_payment_method_type payment_method_type, _payment_method_id uuid, _date date)
RETURNS date LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_closing int; v_due int; v_invoice_month date;
BEGIN
  IF _payment_method_type <> 'credit_card' OR _payment_method_id IS NULL THEN
    RETURN _date;
  END IF;
  SELECT closing_day, due_day INTO v_closing, v_due FROM credit_cards WHERE id = _payment_method_id;
  IF v_closing IS NULL THEN RETURN _date; END IF;

  -- Se dia da compra >= closing_day -> fatura do mês seguinte; senão mês atual.
  -- Vencimento = due_day desse mês de fatura.
  IF EXTRACT(DAY FROM _date)::int >= v_closing THEN
    v_invoice_month := date_trunc('month', _date) + INTERVAL '1 month';
  ELSE
    v_invoice_month := date_trunc('month', _date);
  END IF;
  RETURN (v_invoice_month + (v_due - 1) * INTERVAL '1 day')::date;
END $$;

-- 3. Trigger que mantém invoice_date sempre atualizado em INSERT/UPDATE
CREATE OR REPLACE FUNCTION public.set_invoice_date() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.invoice_date := public.calculate_invoice_date(NEW.payment_method_type, NEW.payment_method_id, NEW.date);
  RETURN NEW;
END $$;

CREATE TRIGGER trg_set_invoice_date BEFORE INSERT OR UPDATE OF date, payment_method_type, payment_method_id
ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.set_invoice_date();

-- 4. Backfill todas as transações existentes
UPDATE public.transactions SET invoice_date = public.calculate_invoice_date(payment_method_type, payment_method_id, date);

-- 5. Index para performance
CREATE INDEX IF NOT EXISTS idx_transactions_invoice_date ON public.transactions(household_id, invoice_date);
```

## Alterações no Código

### `src/lib/invoice-utils.ts` (novo)
Helper TS espelho da função SQL para uso client-side se precisarmos calcular antes do insert (UI preview). Backend já cuida via trigger.

### `src/hooks/useTransactions.ts`
- Tipo `Transaction`: adicionar `invoice_date: string`.
- Filtro de período (`gte/lte`) muda de `.date` para `.invoice_date` (impacta Lançamentos, Relatórios, Budgets, Dashboard mensal).
- Remover lógica de `is_paid: false` para cartão no insert (cartões não usam mais esse campo individualmente — sempre `true`).

### `src/pages/Transactions.tsx`
- Após receber `transactions` filtradas por `invoice_date`, **separar**:
  - Não-cartão → exibir individualmente como hoje.
  - Cartão → agrupar por (cardId + invoice_date/mês) e gerar **um item virtual consolidado** por grupo:
    - `description`: "Fatura {Cartão} – {mês}"
    - `amount`: soma do grupo
    - `date`: invoice_date (vencimento)
    - flag interna `isInvoiceConsolidated=true` para a lista renderizar sem toggle/edit.
- Concatenar e ordenar pela data antes de passar para `TransactionList`.
- Summary recalculado igualmente: cartão entra como despesa única no mês de vencimento.

### `src/components/transactions/TransactionList.tsx`
- Aceitar item consolidado: ícone de cartão + badge "Fatura", **sem botão thumbs**, **sem dropdown editar/excluir** (clique abre `/invoices` ou nada).
- Para itens normais de cartão (caso apareçam em outro contexto), também ocultar o thumbs `is_paid` quando `payment_method_type='credit_card'`.

### `src/components/transactions/TransactionDialog.tsx`
- Observar `payment_method_id` selecionado; se for cartão, **ocultar** o bloco "Status" (`is_paid`) e fixar `is_paid=true` no submit.

### `src/hooks/useCreditCardInvoices.ts`
- **Nenhuma mudança** — continua filtrando pelas `date` reais dentro do período de fechamento. (É o detalhamento da fatura.)

### `src/hooks/useAllTransactions.ts` + `src/components/charts/MonthlyEvolutionChart.tsx` + `CategoryPieChart`
- Trocar agrupamento mensal de `t.date` para `t.invoice_date` para refletir o desembolso real.

### `src/components/dashboard/BudgetOverview.tsx`
- Sem mudança no componente — ele já recebe `transactions` filtradas pela página. Como `useTransactions` agora filtra por `invoice_date`, o budget já passa a contar cartão no mês da fatura automaticamente.

### `src/pages/Forecast.tsx`
- Já filtra `payment_method_type !== 'credit_card'` para pendentes não-cartão. Manter, mas passar a usar `invoice_date` para alinhar com o resto.

### `src/components/invoices/PayInvoiceDialog.tsx`
- Sem mudança funcional — apenas remover o `update is_paid` em massa (não é mais relevante; `is_paid` de cartão sempre true).

## Arquivos Alterados

| Arquivo | Ação |
|---|---|
| Migration SQL | `invoice_date` + função + trigger + backfill + index |
| `src/lib/invoice-utils.ts` | Helper TS opcional |
| `src/hooks/useTransactions.ts` | Tipo + filtro por `invoice_date` |
| `src/pages/Transactions.tsx` | Consolidar cartão em 1 lançamento por fatura |
| `src/components/transactions/TransactionList.tsx` | Suporte a item consolidado + ocultar thumbs cartão |
| `src/components/transactions/TransactionDialog.tsx` | Ocultar `is_paid` quando cartão |
| `src/components/charts/MonthlyEvolutionChart.tsx` | Agrupar por `invoice_date` |
| `src/components/invoices/PayInvoiceDialog.tsx` | Limpar update redundante de `is_paid` |
| `src/integrations/supabase/types.ts` | Auto-regenerado |

## O que NÃO muda

- Página `/invoices` (faturas detalhadas) — continua igual.
- Fluxo "Pagar Fatura".
- Saldos de bancos/carteiras.
- Recurring transactions, transferências, metas.

