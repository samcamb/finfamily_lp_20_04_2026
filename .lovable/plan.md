

# Plano: Refinos Fase 2 — Faturas (revisado)

## Regra obrigatória
Antes de cada mudança, mapear todos os pontos do sistema que tocam a funcionalidade (hooks, páginas, edge functions, RLS) e validar que nada existente quebra. Após implementar, listar onde foi testado.

---

## 1) Estornos em verde no detalhamento da fatura

**Status:** soma já está correta. Falta destaque visual.

**Mudança em `InvoiceDetail.tsx`:**
- Detectar `category.type === 'income'` em cada linha de transação da fatura.
- Renderizar valor em `text-success` (verde) com sinal `−` (porque abate da fatura).
- Adicionar badge sutil "Estorno" ao lado da descrição.
- No card de resumo da fatura, adicionar linha "Estornos: −R$ X" em verde, separada de "Despesas: R$ Y".

**Não muda:** `useCreditCardInvoices.ts` (cálculo já correto: despesas − receitas).

---

## 2) Bug crítico: regra de fechamento/vencimento (CORRIGIR — versão final)

**Regra correta confirmada pelo usuário:**

A referência é **sempre o dia de fechamento**:
- Compra **ANTES OU IGUAL** ao dia de fechamento → entra na **próxima fatura** (a que vai fechar agora)
- Compra **DEPOIS** do dia de fechamento → entra na fatura **seguinte à próxima** (pula um ciclo, ganhando prazo maior)

**Exemplos Ludmila (fecha 27, vence 03):**

| Data compra | Vs fechamento (dia 27) | Fatura fecha em | Vence em |
|---|---|---|---|
| 20/04 | antes (20 ≤ 27) | 27/04 | 03/05 |
| 27/04 | igual (27 ≤ 27) | 27/04 | 03/05 |
| 28/04 | depois (28 > 27) | 27/05 | 03/06 |
| 03/05 | depois (03 do mês seguinte é depois de 27/04) | 27/05 | 03/06 |

**Estrutura das faturas (referência):**
- Fecha 27/03 → engloba 28/02 a 27/03 → vence 03/04
- Fecha 27/04 → engloba 28/03 a 27/04 → vence 03/05
- Fecha 27/05 → engloba 28/04 a 27/05 → vence 03/06

**Algoritmo correto:**

1. Determinar o **mês de fechamento da fatura** que vai receber a compra:
   - Se `dia da compra <= closing_day` → fechamento no **mês corrente** (essa fatura ainda não fechou, vai fechar agora)
   - Se `dia da compra > closing_day` → fechamento no **mês seguinte** (essa fatura já fechou, vai pra próxima)

2. Determinar o **mês de vencimento**:
   - Se `due_day < closing_day` (caso Itaú: vence depois de fechar, no próximo mês) → vencimento = mês seguinte ao mês de fechamento
   - Se `due_day >= closing_day` (cartões onde fecha cedo no mês e vence no mesmo mês, ex: fecha 05 vence 15) → vencimento = mesmo mês do fechamento

3. Vencimento final = `(mês de vencimento) + (due_day - 1) dias`

**Validação completa:**

| Caso | dia | closing | due | dia<=closing? | mês fechamento | due<closing? | mês vencimento | resultado |
|---|---|---|---|---|---|---|---|---|
| Ludmila 20/04 | 20 | 27 | 3 | sim | abril | sim | maio | **03/05** ✓ |
| Ludmila 27/04 | 27 | 27 | 3 | sim | abril | sim | maio | **03/05** ✓ |
| Ludmila 28/04 | 28 | 27 | 3 | não | maio | sim | junho | **03/06** ✓ |
| Ludmila 03/05 | 3 | 27 | 3 | sim | maio | sim | junho | **03/06** ✓ |
| Cartão fecha 05 vence 15, compra 03/04 | 3 | 5 | 15 | sim | abril | não | abril | **15/04** ✓ |
| Cartão fecha 05 vence 15, compra 06/04 | 6 | 5 | 15 | não | maio | não | maio | **15/05** ✓ |

**Mudanças:**

a) **Migration** — atualizar `calculate_invoice_date`:
```sql
CREATE OR REPLACE FUNCTION public.calculate_invoice_date(
  _payment_method_type payment_method_type,
  _payment_method_id uuid,
  _date date
) RETURNS date AS $$
DECLARE
  v_closing int; v_due int;
  v_closing_month date; v_due_month date;
BEGIN
  IF _payment_method_type IS DISTINCT FROM 'credit_card' OR _payment_method_id IS NULL THEN
    RETURN _date;
  END IF;
  SELECT closing_day, due_day INTO v_closing, v_due
  FROM public.credit_cards WHERE id = _payment_method_id;
  IF v_closing IS NULL OR v_due IS NULL THEN RETURN _date; END IF;

  -- Compra <= fechamento: entra na fatura que fecha esse mês
  -- Compra >  fechamento: entra na fatura que fecha mês seguinte
  IF EXTRACT(DAY FROM _date)::int <= v_closing THEN
    v_closing_month := date_trunc('month', _date);
  ELSE
    v_closing_month := date_trunc('month', _date) + INTERVAL '1 month';
  END IF;

  -- Se due < closing, vencimento é no mês seguinte ao fechamento
  IF v_due < v_closing THEN
    v_due_month := v_closing_month + INTERVAL '1 month';
  ELSE
    v_due_month := v_closing_month;
  END IF;

  RETURN (v_due_month + ((v_due - 1) || ' days')::interval)::date;
END $$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;
```

b) **Recalcular faturas existentes** (todos os cartões):
```sql
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT id FROM public.credit_cards LOOP
    PERFORM public.recalculate_card_invoices(r.id);
  END LOOP;
END $$;
```

c) **Espelhar no frontend** em `src/lib/invoice-utils.ts` (usado na pré-visualização do `TransactionDialog`).

d) **Memory** — atualizar `mem://features/transactions-page/credit-card-invoice-date` com a nova regra e tabela de validação.

---

## 3) Importador: parcelamento da parcela atual em diante

**Snippet pra colar no Gem do Gemini (entrego em chat após implementar):**

> Para **cada linha parcelada da fatura**, você DEVE:
> 1. Manter no `description` o padrão `Estabelecimento (NN/MM)` — ex: `Magalu (03/10)`.
> 2. Adicionar campos extras: `installment_current: 3`, `installment_total: 10`.
> 3. O `amount` é o valor da **parcela atual** (não o total da compra), pois é o que aparece na fatura.
> 4. A `date` é a data da **compra original**, não a data da parcela.

**Mudança em `ImportStatementDialog.tsx`:**
- Aceitar `installment_current` e `installment_total` no schema do JSON.
- Quando ambos presentes e `current < total`: gerar `total - current + 1` parcelas, começando do mês de fatura corrente.
- Cada parcela com `installment_number` correto (current → total) e mesmo `installment_group_id`.
- Manter o regex "(NN/MM)" como fallback caso o Gemini só envie no nome.

**Limpeza dos lançamentos da Ludmila (cartão Itaú):**
- Vou rodar `SELECT` (read-only) para listar todos os parcelados atuais do Itaú da Ludmila com `installment_group_id`, número de parcelas geradas, valores e datas.
- Te mostro o relatório → você confirma o que está errado → migration cirúrgica de DELETE separada.
- **Não vou deletar nada antes de você ver e aprovar.**

---

## 4) Fatura virtual + pagamentos parciais com abatimento progressivo

**Conceito final:**

- **Lançamento virtual da fatura** (linha consolidada que aparece em `Transactions.tsx` no mês do vencimento): NÃO afeta saldo. É previsão visual.
- Quando o usuário paga via `PayInvoiceDialog` (parcial ou total):
  - Cria 1 transação real na conta de origem com a data e valor informados, `is_paid=true` → essa SIM abate o saldo da conta.
  - Registra em `credit_card_invoice_payments` com `transaction_id` apontando pra essa transação.
- O lançamento virtual mostra: `Total fatura − soma dos pagamentos = restante`.
- Quando `restante <= 0.01` → a linha virtual **some** da lista de Lançamentos.
- Dentro da página da fatura: lista todos os pagamentos individuais, cada um editável/excluível, e botão "Pagar Fatura" sempre disponível enquanto restar saldo.

**Mudanças:**

a) **`useAccountBalances.ts`** — confirmar que abate só transações reais (`is_paid=true`, não-cartão). Pagamento de fatura já é uma transação real → abate corretamente. Validar que faturas virtuais não interferem.

b) **`Transactions.tsx`** (lista consolidada de fatura):
- Subtrair `paidAmount` do total exibido: `"Fatura Itaú - 04/2026 — R$ 4.000 (R$ 1.000 já pago de R$ 5.000)"`.
- **Ocultar** quando `total - paidAmount <= 0.01`.
- Clique continua redirecionando pra `/invoices/[cardId]?month=YYYY-MM`.

c) **`PayInvoiceDialog.tsx`** — confirmar:
- Permite data anterior a hoje (controle retroativo). ✓
- Default valor = restante; default data = hoje (ambos editáveis).
- Após pagar: invalidar `['transactions']`, `['credit-card-invoices']`, `['account-balances']`, `['card-limit-used']`, `['all-transactions']`.

d) **`InvoiceDetail.tsx`** — validar:
- Botão "Pagar Fatura" habilitado enquanto `restante > 0.01`. ✓
- Cada pagamento mostra valor + data + conta de origem + botões editar/excluir. ✓
- Excluir pagamento → deleta registro + transação espelho → saldo volta. ✓

e) **`useCreditCardInvoices.ts`** — adicionar campo `remaining = total - paidAmount` no retorno.

---

## Arquivos / áreas afetadas

| # | Arquivo / Mudança |
|---|---|
| 1 | `src/pages/InvoiceDetail.tsx` — verde + badge "Estorno" |
| 2 | Migration: nova `calculate_invoice_date` + recalcular todos os cartões |
| 2 | `src/lib/invoice-utils.ts` — espelhar lógica nova |
| 2 | Memory `credit-card-invoice-date.md` — atualizar |
| 3 | `src/components/settings/ImportStatementDialog.tsx` — aceitar `installment_current`/`installment_total` |
| 3 | Snippet pro Gemini (em chat) |
| 3 | SQL relatório Itaú Ludmila (read-only) |
| 4 | `src/hooks/useCreditCardInvoices.ts` — expor `remaining` |
| 4 | `src/pages/Transactions.tsx` — exibir restante + ocultar quando zerada |
| 4 | `src/components/invoices/PayInvoiceDialog.tsx` — confirmar invalidações |
| 4 | `src/pages/InvoiceDetail.tsx` — confirmar fluxo múltiplos pagamentos |

## Migration (1 SQL)

```sql
CREATE OR REPLACE FUNCTION public.calculate_invoice_date(...) -- nova lógica
DO $$ ... PERFORM recalculate_card_invoices(...) ... END $$;
```

## Ordem de execução

1. **Migration `calculate_invoice_date` + recálculo geral** (arruma faturas existentes imediatamente)
2. Frontend `invoice-utils.ts` + memory
3. Estornos em verde
4. Importador aceitar `installment_current`/`installment_total`
5. `useCreditCardInvoices.remaining` + ocultar fatura virtual zerada
6. Relatório SQL Itaú Ludmila (read-only) → você decide → migration de limpeza separada

## QA obrigatório
1. Ludmila (Itaú fecha 27 vence 03): criar lançamentos em 20/04, 27/04, 28/04, 03/05 → confirmar 03/05, 03/05, 03/06, 03/06
2. Outro cartão (ex: fecha 05 vence 15): compra 03/04 → 15/04; compra 06/04 → 15/05
3. Faturas antigas: abrir `/invoices` e conferir que valores migraram corretamente após recálculo
4. Estorno: abrir fatura com estorno → linha verde com badge
5. Pagamento parcial: pagar R$ 1.000 de fatura R$ 5.000 → linha em Lançamentos vira "R$ 4.000 restante" e saldo da conta cai R$ 1.000
6. Pagar restante → linha some de Lançamentos
7. Editar pagamento (mudar valor) → saldo + restante recalculam
8. Excluir pagamento → saldo volta + linha reaparece
9. Importar fatura com "Magalu (03/10)" → cria 8 parcelas (3 a 10)
10. Mobile (375px) e desktop (1213px)

## O que NÃO muda
- Schema (sem novas colunas)
- RLS
- Edge functions
- Fluxo do Telegram
- Lógica de saldo (`useAccountBalances`)

