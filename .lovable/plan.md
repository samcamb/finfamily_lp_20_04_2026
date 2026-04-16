
## Investigação

**Bug da data de vencimento:** Imagem mostra "Abril 2026" com vencimento "20/06/2026" — deveria ser 20/05. Isso indica que `InvoiceDetail.tsx` está calculando errado o `due_date` exibido (provavelmente usando o mês de fechamento + 2 ao invés de mês da fatura).

Preciso confirmar lendo `InvoiceDetail.tsx` e `useCreditCardInvoices.ts`.

**Lançamentos:** Mostra "Fatura C6 Samuel - 05/2026" em 19/05/2026 — correto. Compra foi 15/04, fechamento dia 11 → 15 >= 11 → fatura mês seguinte (Maio), vence dia 19/05. ✓

**O usuário quer:**
1. Corrigir data de vencimento mostrada na página da fatura
2. Mostrar preview "Esta compra entrará na fatura de XX/XX" no `TransactionDialog` ao selecionar cartão + data
3. Confirmar que function/trigger `calculate_invoice_date` existe (✓ já existe)
4. Ajustar `n8n-transaction-handler` para garantir que aceite apenas dados básicos (sem `invoice_date`) — trigger preenche
5. Joia (is_paid) na fatura consolidada — permitir marcar fatura paga

Vou verificar arquivos.
<lov-tool-use id="toolu_vrtx_011aeSauwsDsCZKUtH6qGqBN" name="code--view" integration-id="code" data="{\"file_path\": \"src/pages/InvoiceDetail.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01Qe2L9ygHB9mtpBdrtdsLWz" name="code--view" integration-id="code" data="{\"file_path\": \"src/hooks/useCreditCardInvoices.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01No8GzDePDxEv8iJzoHkjYZ" name="code--view" integration-id="code" data="{\"file_path\": \"supabase/functions/n8n-transaction-handler/index.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_0182zd2xYmx3ETZi5AhNTAoP" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/transactions/TransactionDialog.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01QGJpMB9gBPDk222cFSaCsP" name="code--view" integration-id="code" data="{\"file_path\": \"src/pages/InvoiceDetail.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01JgfT46Mc5HxPdoNuBAdnuU" name="code--view" integration-id="code" data="{\"file_path\": \"src/hooks/useCreditCardInvoices.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01G4zhiYMsQFdihMmXtEXThs" name="code--view" integration-id="code" data="{\"file_path\": \"supabase/functions/n8n-transaction-handler/index.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01MEXHxHgk7F5gQL8nvPUPnn" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/transactions/TransactionDialog.tsx\"}">
</lov-tool-use>
Now I have enough context. Let me analyze the issue with the invoice date display.

The bug in InvoiceDetail: `useCreditCardInvoices` defines `dueDate` as `new Date(periodEnd.getFullYear(), periodEnd.getMonth() + 1, dueDay)` — this adds another month to periodEnd. For an April invoice (closing Apr 11, period Mar 12-Apr 11), periodEnd is Apr 11 → dueDate becomes June 20 (wrong). It should be May 20 (the `due_day` of the month following the closing month, or actually using the SQL function).

Also: invoice "month label" uses periodEnd, so an invoice closing Apr 11 is labeled "Abril" with the latest purchase on Apr 15 going into the May invoice... but here purchase was Apr 15 (after Apr 11 closing), so it should land in May invoice (closing May 11), due Jun 20. Hmm wait — the screenshot shows transaction on 15/04, closing day 11. So 15 >= 11 → invoice month next (May), due Jun 20. That matches "Vencimento 20/06/2026". So Vencimento may be correct! But the label "Abril 2026" is wrong — should be "Maio 2026". And in Lançamentos, it shows "Maio 2026 / Fatura - 19/05/2026" which contradicts SQL trigger calculation (due_day=20).

Let me check the SQL more carefully. Actually `(v_invoice_month + ((v_due - 1) || ' days')::interval)::date` — if `v_due=20`, this adds 19 days to first of month → day 20. ✓. But screenshot shows 19/05. So the trigger must have calculated invoice for May 19 not 20... Maybe due_day is 20 but timezone shifting -1? Let me check.

Actually let me query the data.
<lov-tool-use id="toolu_vrtx_013NZbpXnGB42SFJwJGb6prB" name="supabase--read_query" integration-id="supabase" data="{\"query\": \"SELECT t.id, t.date, t.invoice_date, t.amount, t.description, c.name as card, c.closing_day, c.due_day FROM transactions t LEFT JOIN credit_cards c ON c.id=t.payment_method_id WHERE t.payment_method_type='credit_card' ORDER BY t.created_at DESC LIMIT 10;\"}">
</lov-tool-use>
Good — SQL trigger is correct. `invoice_date=2026-05-20` for the C6 transaction. The "19/05/2026" shown in Lançamentos is a timezone bug — `format(new Date(invoice_date))` parses YYYY-MM-DD as UTC midnight, and with local TZ -3, it shows previous day.

The InvoiceDetail shows "Vencimento 20/06/2026" but that's the May invoice (correct due date), but mislabeled "Abril 2026" — bug in `useCreditCardInvoices` label calculation.

Now let me also note: the existing `useCreditCardInvoices` builds invoices from `date` periods — it doesn't use the new `invoice_date`. Better: use `invoice_date` to group instead of period-by-date.

<lov-plan>

# Plano: Corrigir Bugs de Data + Trigger UPSERT + Preview de Fatura + n8n

## Problemas identificados

### A. Label da fatura errado em `/invoices/:cardId`
`useCreditCardInvoices` calcula período pela `date` real (Mar 12 → Abr 11) e rotula como "Abril 2026". Mas a despesa nesse período (compra dia 15/04, depois do fechamento dia 11) na verdade vai cair na fatura **de Maio** (vencimento Jun 20). O hook mistura dois conceitos. Precisa **agrupar por `invoice_date`** (mês de vencimento) — espelhando o que `Transactions.tsx` já faz.

### B. Datas exibidas com 1 dia a menos
`new Date('2026-05-20')` é parseado como UTC; em TZ -3 mostra "19/05". Padronizar uso de `parseISO` ou `format(new Date(date + 'T00:00:00'))`.

### C. Trigger atual cobre INSERT/UPDATE mas não cobre todas as origens
Já existe `trg_set_invoice_date` BEFORE INSERT OR UPDATE OF (date, payment_method_type, payment_method_id). Está correto — confirma o requisito do usuário (inteligência centralizada no Postgres). Vou apenas garantir que dispara também quando `closing_day`/`due_day` do cartão mudarem (recálculo em massa via função utilitária).

### D. `TransactionDialog` não mostra preview da fatura ao escolher cartão
Ao selecionar cartão + data, exibir "Esta compra entrará na fatura de **Maio/2026**, vencimento **20/05/2026**".

### E. `n8n-transaction-handler` não precisa mudar a lógica de cálculo
A trigger SQL já calcula `invoice_date` automaticamente em qualquer INSERT — o n8n manda `date` + `payment_method_id` e o banco resolve. Vou apenas:
- Adicionar log/retorno do `invoice_date` calculado (útil pro bot responder "lançado na fatura de X").
- Garantir que cartão sempre entre como `is_paid: true` (igual UI).
- Documentar quais campos o n8n pode enviar.

## Mudanças

### 1. `src/hooks/useCreditCardInvoices.ts` — refatorar para usar `invoice_date`
Em vez de calcular período por `date` real:
```
SELECT * FROM transactions 
WHERE card_id = X 
  AND invoice_date BETWEEN <início mês alvo> AND <fim mês alvo>
```
- `monthOffset` define qual mês de **vencimento** mostrar.
- `dueDate` = primeiro `invoice_date` encontrado (todos do grupo são iguais).
- `period.label` = mês/ano do `invoice_date`.
- `closingDay`/`dueDay` continuam vindo de `credit_cards`.
- `period.start/end` (usado no `PayInvoiceDialog`) continuam sendo o range real de `date` da fatura — calculado a partir do `invoice_date`: período = (mês anterior do invoice +1 dia após closing) até (closing do mês do invoice).

### 2. Função SQL `recalculate_card_invoices(card_id)` + chamar quando editar cartão
```sql
CREATE FUNCTION recalculate_card_invoices(_card_id uuid) ...
-- UPDATE transactions SET invoice_date = calculate_invoice_date(...) WHERE payment_method_id = _card_id;
```
Trigger AFTER UPDATE OF closing_day, due_day ON credit_cards chama essa função. Garante 200+ cartões diferentes funcionando dinamicamente.

### 3. `src/components/transactions/TransactionDialog.tsx` — preview de fatura
Quando `payment_method_id` for cartão, calcular via `calculateInvoiceDate` (helper TS já existe) usando `closing_day`/`due_day` do cartão e exibir bloco abaixo da data:
```
🗓 Esta compra entrará na fatura de Maio/2026 (vencimento 20/05/2026)
```

### 4. Corrigir formatação de datas YYYY-MM-DD
Em `Transactions.tsx`, `InvoiceDetail.tsx`, `TransactionList.tsx`: trocar `new Date(t.date)` / `new Date(t.invoice_date)` por `new Date(date + 'T00:00:00')` (ou usar `parseISO` do date-fns) para evitar shift de timezone.

### 5. `supabase/functions/n8n-transaction-handler/index.ts`
- No retorno de sucesso, incluir `invoice_date` quando for cartão (vem do `RETURNING`).
- Para cartão, forçar `is_paid: true` (alinhado com UI).
- Sem mudança de lógica de cálculo — banco resolve via trigger.

### 6. Memória — atualizar `credit-card-invoice-date.md` com detalhes do agrupamento e novo trigger de recálculo.

## Para o n8n (resposta direta ao usuário)

O n8n **NÃO precisa** calcular nada de fatura. Só precisa enviar:

| Campo | Obrigatório | Notas |
|---|---|---|
| `action` / `action_intent` | sim | "create_transaction", "transfer", "mark_paid" |
| `amount` | sim | número |
| `description` | recomendado | string |
| `categoryName` | opcional | string — auto-cria se não existir |
| `accountName` | sim | nome do cartão/conta — fuzzy match |
| `type` | sim | "income", "expense", "transfer" |
| `date` | opcional | YYYY-MM-DD; default = hoje |
| `is_paid` | opcional | bool; cartão sempre vira `true` |
| `installment_total` | opcional | inteiro |
| `toAccountName` | só transfer | string |

O `invoice_date` é calculado **100% no banco** pela trigger ao inserir, usando `closing_day`/`due_day` do cartão associado. Funciona para 200+ cartões sem nenhuma lógica adicional no n8n.

## Arquivos alterados

| Arquivo | Ação |
|---|---|
| Migration SQL | `recalculate_card_invoices()` + trigger em `credit_cards` |
| `src/hooks/useCreditCardInvoices.ts` | Reescrever para agrupar por `invoice_date` |
| `src/components/transactions/TransactionDialog.tsx` | Preview de fatura ao escolher cartão |
| `src/pages/Transactions.tsx` | Fix timezone na exibição da data |
| `src/components/transactions/TransactionList.tsx` | Fix timezone na exibição da data |
| `src/pages/InvoiceDetail.tsx` | Fix timezone (label + lista) |
| `supabase/functions/n8n-transaction-handler/index.ts` | Forçar `is_paid=true` para cartão; retornar `invoice_date` |
| `.lovable/memory/.../credit-card-invoice-date.md` | Atualizar |

## O que NÃO muda
- Lógica do trigger `trg_set_invoice_date` (já correta).
- Helper `calculateInvoiceDate` em `src/lib/invoice-utils.ts`.
- Fluxo de "Pagar Fatura" / saldos / orçamentos.

