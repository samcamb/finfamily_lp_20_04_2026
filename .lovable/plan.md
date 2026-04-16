

## Investigação

Preciso entender a estrutura atual antes de propor mudanças. Vou ler os arquivos-chave: TransactionDialog (categorias quando cartão), TransactionList (edição inline), InvoiceDetail (detalhes de cada lançamento), AppSidebar (menu), e plan-tiers (nomenclatura).
<lov-tool-use id="toolu_vrtx_01YRpUEjxPWVmMbReZF5AhJp" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/transactions/TransactionDialog.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_014Vp1qzLDPmVHgWqGssxFUU" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/transactions/TransactionList.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01JL97j5ek7dzTBSVPWw2DUM" name="code--view" integration-id="code" data="{\"file_path\": \"src/pages/InvoiceDetail.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_018rPrAzLx3vsgjbqX5fwP96" name="code--view" integration-id="code" data="{\"file_path\": \"src/hooks/useCreditCardInvoices.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01PAArVi4GmKbphArw19BYVW" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/layout/AppSidebar.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01SPEdBfYVqngzueDVsGbTrh" name="code--view" integration-id="code" data="{\"file_path\": \"src/pages/Invoices.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01TFLgiP4gjPnJoCwfQpKfFC" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/transactions/TransactionDialog.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01W3p5ndvuf3tYweD6SqtrLC" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/transactions/TransactionList.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_012TnXAtzDTZuKgtJDUxNhZe" name="code--view" integration-id="code" data="{\"file_path\": \"src/pages/InvoiceDetail.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01DtEvaspth8hfowUvzhxj5c" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/layout/AppSidebar.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01UEJiiLgDxvA5ixqPvvd6wV" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/invoices/CreditCardInvoices.tsx\"}">
</lov-tool-use>
Now I have what I need. Let me check the categories filtering in TransactionDialog — the issue is that the user said when selecting credit card, categories don't show. Let me check `useTransactions` insert logic to see how categories are filtered. Actually issue #2: when you choose credit card, the categories don't appear. Could be a filter applied somewhere. Let me check.
<lov-tool-use id="toolu_vrtx_011bwou5dTzswxHdX92ZB9xp" name="code--search_files" integration-id="code" data="{\"query\": \"type === 'income'\", \"include_patterns\": \"src/components/transactions/*.tsx,src/hooks/useTransactions.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01Y23qeM8boT9CBXz6St3Uua" name="code--view" integration-id="code" data="{\"file_path\": \"src/hooks/useTransactions.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01VANACZ7fVZYiRyPGafENh5" name="code--view" integration-id="code" data="{\"file_path\": \"src/pages/Transactions.tsx\"}">
</lov-tool-use>
For #2 (categories not showing for credit card): The `TransactionDialog` opened from `InvoiceDetail` doesn't receive `categories` prop, so the list is empty. Same in `CreditCardInvoices`. That's the bug.

Let me check `useCreditCardInvoices` and `usePaymentMethods` for limit handling, then `useHousehold` for plan_tier.
<lov-tool-use id="toolu_vrtx_01LXMhuXiZvFTTeKa6HQdj8x" name="code--view" integration-id="code" data="{\"file_path\": \"src/hooks/useCreditCardInvoices.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01AFJL9CUtyetqxKGCvKq8AZ" name="code--view" integration-id="code" data="{\"file_path\": \"src/hooks/useHousehold.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_015MgsPqhahiyxNVxG51tuiB" name="code--view" integration-id="code" data="{\"file_path\": \"src/hooks/usePaymentMethods.ts\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_011r28ozjDS779KAnfGgSDjk" name="code--view" integration-id="code" data="{\"file_path\": \"src/integrations/supabase/types.ts\", \"lines\": \"1-100\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_0142xzrFatpLQE1UeAYs6316" name="code--search_files" integration-id="code" data="{\"query\": \"plan_tier\", \"include_patterns\": \"src/**/*.tsx,src/**/*.ts\"}">
</lov-tool-use>
Now I have full context. Let me also note: renaming plan_tier enum values requires DB migration. The current enum is `'free' | 'pro' | 'master'` and the user wants `Free | Essential | Direct | Private` (4 tiers, adding one).

<lov-plan>

# Plano: Cartões na sidebar, edição inline de categoria, detalhes na fatura, plano "Milhas" (em breve), e renomear planos

## Mapa rápido das 8 demandas

| # | Demanda | Onde |
|---|---|---|
| 1 | Cartões na sidebar + página detalhada com limite/utilização que se recompõe ao pagar fatura | `AppSidebar.tsx` + `InvoiceDetail.tsx` |
| 2 | Categorias não aparecem ao escolher cartão no dialog | `CreditCardInvoices.tsx`, `InvoiceDetail.tsx` |
| 3 | Editar categoria inline na lista + ações editar/duplicar/excluir | `TransactionList.tsx`, `Transactions.tsx` |
| 4 | Mostrar campos completos + ações em cada lançamento da fatura | `InvoiceDetail.tsx` |
| 5 | Editar categoria inline também na lista da fatura | `InvoiceDetail.tsx` |
| 6 | Menu "Controle de Milhas" com aviso "em breve" (Private) | `AppSidebar.tsx`, `App.tsx` (rota) |
| 7 | Renomear planos: Free / Essential / Direct / Private | DB migration + `useHousehold`, `Admin`, `AppSidebar`, etc. |
| 8 | Metas só liberadas no plano Direct | `Goals.tsx`, `AppSidebar.tsx` |

---

## 1. Cartões na sidebar + controle de limite

### `AppSidebar.tsx`
- Adicionar grupo expansível **"Cartões"** abaixo de "Lançamentos", listando cada cartão (`useCreditCards`) como sub-item navegando para `/invoices/:cardId`.
- Item raiz "Cartões" navega para `/invoices` (lista geral).

### `InvoiceDetail.tsx` — adicionar bloco "Limite do cartão"
Acima do bloco de fatura, novo card mostrando:
- **Limite total** (`credit_limit`)
- **Limite utilizado** = soma de TODAS as transações de cartão do `cardId` cuja fatura **ainda NÃO foi paga** (qualquer `is_paid=false` em `payment_method_type='credit_card'`)
- **Limite disponível** = `credit_limit - utilizado`
- Barra de progresso `Progress` com cor por threshold (verde <70%, amarelo 70-90%, vermelho >90%)

Lógica: quando o usuário paga uma fatura via `PayInvoiceDialog`, o fluxo já marca todas as transações daquele período como `is_paid=true` (manter). Assim o "utilizado" cai automaticamente e o limite "volta".

> Nota: hoje as transações de cartão são forçadas a `is_paid=true` no insert. Vamos **alterar** essa regra: cartão entra como `is_paid=false` por padrão e só vira `true` quando a fatura for paga. Isso faz o limite funcionar de verdade. Ajustar `useTransactions.ts` (remover o force `true` para cartão) e revisar `n8n-transaction-handler` (mesmo comportamento).

---

## 2. Categorias não aparecem no dialog ao escolher cartão

**Causa:** `CreditCardInvoices.tsx` e `InvoiceDetail.tsx` abrem `<TransactionDialog>` **sem passar `categories`** (prop default = `[]`).

**Fix:** chamar `useCategories()` nesses componentes e passar `categories={categories}` para o dialog.

---

## 3. Edição inline de categoria + ações na lista de Lançamentos

### `TransactionList.tsx`
- Substituir o `Badge` da coluna Categoria por um `<Select>` compacto (estilo "ghost") que ao mudar chama `onChangeCategory(transaction.id, newCategoryId)`. Mantém o ícone + nome.
- Lista do select agrupada (income/expense) — reaproveitar lógica do `TransactionDialog`.
- No `DropdownMenu` de ações, adicionar item **"Duplicar"** entre Editar e Excluir.

### `Transactions.tsx`
- Implementar `handleChangeCategory(id, categoryId)` chamando `updateTransaction.mutateAsync({ id, category_id })`.
- Implementar `handleDuplicate(transaction)`: chamar `createTransaction.mutateAsync` com os mesmos dados, `date = hoje`, sem id/installment.
- Passar `categories` + `onChangeCategory` + `onDuplicate` para `<TransactionList>`.

> Item consolidado de fatura continua sem inline edit (já tem `hideActions`).

---

## 4 + 5. Detalhes completos + ações em cada lançamento da fatura

### `InvoiceDetail.tsx` — lista interna de lançamentos
Para cada linha mostrar:
- Descrição
- Quem comprou (`profile.first_name`)
- Categoria (com **edição inline** via Select compacto) 
- Data da compra (`date` real, formatada `dd/MM`)
- Badge parcelado `n/N` quando aplicável
- Valor

Ações por linha (DropdownMenu `MoreHorizontal`): **Editar / Duplicar / Excluir** — todas reaproveitam o `TransactionDialog` (editar) ou chamadas Supabase já existentes.

Para isso o `useCreditCardInvoices` precisa também retornar `category_id` (hoje só retorna `category.name`). Adicionar `category_id, payment_method_id, payment_method_type, installment_group_id` ao SELECT.

---

## 6. Menu "Controle de Milhas"

### `AppSidebar.tsx`
- Adicionar item `{ title: "Controle de Milhas", url: "/milhas", icon: Plane }` (lucide-react).
- Badge "Em breve" ao lado quando `plan_tier !== 'private'`; sempre clicável.

### Nova rota `/milhas` → `src/pages/Milhas.tsx`
- Página simples com card centralizado: ícone + "Controle de Milhas em desenvolvimento" + "Disponível em breve no plano Private".
- Registrar em `App.tsx`.

---

## 7. Renomear planos: Free / Essential / Direct / Private

### Migration SQL
```sql
-- Adicionar novos valores ao enum
ALTER TYPE plan_tier ADD VALUE IF NOT EXISTS 'essential';
ALTER TYPE plan_tier ADD VALUE IF NOT EXISTS 'direct';
ALTER TYPE plan_tier ADD VALUE IF NOT EXISTS 'private';

-- Migração de dados (mapear antigos → novos)
UPDATE households SET plan_tier='essential' WHERE plan_tier='pro';
UPDATE households SET plan_tier='private'   WHERE plan_tier='master';
-- 'free' permanece
```
Não removemos os valores antigos do enum (Postgres não permite remover valores de enum sem recriar). Eles ficam órfãos sem uso.

### Código (atualizar em todos os pontos):
- `useHousehold.ts` → `plan_tier: 'free' | 'essential' | 'direct' | 'private'`
- `AppSidebar.tsx` → label/cores dos 4 planos
- `Admin.tsx` → opções do `<Select>` de planos
- `HouseholdSettings.tsx` → labels
- `AppLayout.tsx` → trial só roda no plano `'free'` (sem mudança lógica)

Cores sugeridas: Free (cinza), Essential (azul), Direct (verde/teal), Private (dourado #d4af50).

---

## 8. Metas (Goals) só no Direct

### `AppSidebar.tsx`
- Item "Metas" sempre visível, mas com badge "Direct" quando `plan_tier ∉ {direct, private}`.

### `Goals.tsx`
- Se `plan_tier ∉ {direct, private}`, mostrar tela de "Upgrade necessário" no lugar do conteúdo (ícone + texto + link p/ Settings).

> Mesma lógica já existe pra Master/Pro em `HouseholdSettings`, vamos seguir o padrão.

---

## Arquivos alterados

| Arquivo | Ação |
|---|---|
| Migration SQL | Adicionar enums `essential`, `direct`, `private` + UPDATE migrando `pro`→`essential`, `master`→`private` |
| `src/components/layout/AppSidebar.tsx` | Grupo Cartões expansível + Milhas + Metas com badges de plano + nomes de plano novos |
| `src/pages/InvoiceDetail.tsx` | Card de limite/utilização + lista detalhada com edição inline + ações + `useCategories` |
| `src/components/invoices/CreditCardInvoices.tsx` | Passar `categories` ao TransactionDialog |
| `src/components/transactions/TransactionList.tsx` | Select inline de categoria + ação Duplicar |
| `src/pages/Transactions.tsx` | `handleChangeCategory` + `handleDuplicate` + props |
| `src/hooks/useCreditCardInvoices.ts` | SELECT incluindo `category_id`, `payment_method_id`, `payment_method_type`, `installment_group_id` |
| `src/hooks/useTransactions.ts` | Remover `is_paid=true` forçado p/ cartão (passa a ser `false` até pagar fatura) |
| `supabase/functions/n8n-transaction-handler/index.ts` | Mesma regra: cartão entra com `is_paid=false` |
| `src/hooks/useHousehold.ts` | Tipo `plan_tier` com 4 novos valores |
| `src/pages/Admin.tsx` | Select com 4 planos novos |
| `src/components/settings/HouseholdSettings.tsx` | Labels novos + restrição de membros pro plano `private` |
| `src/components/layout/AppLayout.tsx` | Trial check inalterado (`'free'`) |
| `src/pages/Milhas.tsx` | Nova página "em desenvolvimento" |
| `src/App.tsx` | Registrar rota `/milhas` |
| `src/pages/Goals.tsx` | Bloqueio de plano (mostrar upgrade pra quem não é `direct`/`private`) |
| `.lovable/memory/features/plan-tiers` | Atualizar nomes |

## O que NÃO muda

- Lógica de `invoice_date`, triggers SQL existentes, `calculateInvoiceDate`.
- Fluxo geral de transações não-cartão.
- Saldos, transferências, recorrências, relatórios.

