

# Plano: Personal Banker + 11 correções no sistema

## Regra obrigatória (vale para todas as mudanças)
Antes de cada alteração, mapear todos os pontos do sistema que tocam aquela funcionalidade (hooks, páginas, edge functions, RLS) e confirmar que nada existente quebra. Após implementar, listar onde foi testado.

---

## 1) Personal Banker (representação por usuário)

**Objetivo:** Mylla (admin) entra como Personal Banker em qualquer household, age como membro daquela família, e cada lançamento/edição registra **quem foi o usuário representado + que foi o Personal Banker que executou**.

**Mudanças:**
- Migration: adicionar coluna `acted_by_admin_id uuid` em `transactions` (e em `credit_card_invoice_payments`) — NULL quando o próprio dono lança; preenchido com o id do admin quando há impersonation.
- Bloquear criação de novos admins: trigger BEFORE INSERT em `user_roles` que rejeita `role = 'admin'` se o e-mail do `user_id` não for `samuelcambui@gmail.com` ou `mylla@myllamagalhaes.com.br`. Promover Mylla para admin via SQL agora (se ainda não for).
- Frontend: na página `/admin`, adicionar botão **"Entrar como Personal Banker"** ao lado de cada household → abre seletor de membro daquele household → grava em `sessionStorage` `{ impersonated_user_id, impersonated_household_id, banker_id }`.
- Novo `ImpersonationContext` que sobrepõe `useAuth().profile.household_id` quando ativo. Banner amarelo fixo no topo: **"👔 Personal Banker ativo: você está agindo como [Nome] da família [X]. Sair"**.
- Em todos os hooks de `INSERT/UPDATE` (`useTransactions`, `useCreditCardInvoices`, `usePayInvoice`), quando impersonation está ativa: setar `created_by_profile_id = impersonated_user_id` e `acted_by_admin_id = banker_id`.
- Edge function `n8n-transaction-handler`: ignorar (Personal Banker é UI-only, Telegram continua sendo o próprio usuário).
- Lista de transações: quando `acted_by_admin_id != null`, mostrar badge sutil "via Personal Banker".

## 2) Joinha (✓/⏳) reflete no saldo do banco

**Hoje:** o "saldo aparente" do banco mostra todos os lançamentos. Precisa abater **apenas** itens com `is_paid = true`.

**Mudança:** revisar `useAccountBalances.ts` — somar/subtrair só transações com `is_paid = true` para contas bancárias e carteiras (cartão já é tratado por `invoice_date` + pagamento de fatura). Itens com `is_paid = false` ficam visíveis na lista mas **não** alteram saldo.

## 3) Receitas / Despesas / Saldo no Dashboard

**Regra:** mostrar **apenas valores realizados** (`is_paid = true` para bancos/carteiras + faturas de cartão pagas). Lançamentos pendentes só aparecem em "Próximos / Forecast", nunca nos KPIs principais.

**Mudança:** ajustar `DashboardOverview.tsx` e qualquer agregação dos cards Receitas/Despesas/Saldo para filtrar `is_paid = true`.

## 4) Telegram: "paguei X" → marcar lançamento existente como pago

**Já existe** parcialmente (`action_intent: "mark_paid"` no n8n handler).

**Validar e corrigir:**
- Confirmar que a busca encontra lançamentos `is_paid = false` por descrição parcial (LIKE) + (opcional) conta.
- Se encontrar, fazer `UPDATE is_paid = true` (sem criar nova transação) e abater do saldo da conta informada.
- Se não encontrar, retornar erro amigável no Telegram: "Não encontrei lançamento pendente com 'aluguel'. Quer criar um novo?"
- Atualizar a memory `mem://features/telegram-integration/n8n-handler-comprehensive` com o exemplo "paguei aluguel pela conta do picpay".

## 5) Formatação BRL universal (R$ 1.234,56)

**Mudança:**
- Criar/consolidar utilitário `src/lib/currency.ts` com `formatBRL(value)` e `parseBRL(string)` (aceita "5000", "5.000", "5.000,00", "5000,5").
- Substituir todos os `<Input type="number">` de valor em formulários (`TransactionDialog`, `RecurringTransactionDialog`, `PayInvoiceDialog`, `BankAccountDialog`, `CreditCardDialog`, `WalletDialog`, `GoalDialog`, `AddFundsDialog`, `CategoriesSettings` salário) por um novo componente `CurrencyInput` que:
  - Exibe formatado (R$ 5.000,00)
  - Aceita vírgula como decimal e ponto como milhar
  - Devolve `number` puro pro state
- Em todas as listagens (`TransactionList`, `CreditCardInvoices`, KPIs, Forecast, Reports), garantir uso de `formatBRL`.

## 6) Budgets: filtro Pagos / Pendentes / Todos

**Mudança em `Budgets.tsx`:** adicionar 3 toggles (Todos / ✓ Pagos / ⏳ Pendentes) que filtram quais transações entram no consumo da categoria do mês. Default = Todos.

## 7) Editar lançamento = mesmo dialog de criar

**Hoje:** edição esconde campos (parcelamento, recorrência, recibo, transferência).

**Mudança:** unificar `TransactionDialog.tsx` para mostrar **exatamente** os mesmos campos no modo `edit` que no modo `create` (incluindo dentro de faturas via `InvoiceDetail`). Bloquear apenas campos que tecnicamente não fazem sentido em edição (ex: alterar parcelamento de uma parcela já lançada — mantém a checkbox "aplicar a todas" só pra categoria/descrição).

---

## Faturas

## 8) Estorno na importação de fatura → income que abate

**Já feito parcialmente** (importador aceita valor negativo). **Validar:**
- `ImportStatementDialog.tsx` deve criar como `type: "income"`, `amount` positivo, prefixo "Estorno - ".
- `CreditCardInvoices.tsx` deve **somar receitas e subtrair despesas** ao calcular total da fatura (hoje pode estar somando tudo como despesa).
- Na tela da fatura, mostrar estornos com badge verde.

## 9) Novos lançamentos dentro da fatura não carregam

**Investigar `InvoiceDetail.tsx`:** após criar transação, invalidar queries `['transactions']`, `['credit-card-invoices']` e `['account-balances']`. Provavelmente falta `queryClient.invalidateQueries` no `onSuccess`.

## 10) Validar regra de fechamento/vencimento

**Já existe trigger `calculate_invoice_date`.** Validar com a regra do usuário:
- Cartão fecha 27, vence 03. Compra 20/04 → fatura vence 03/04 (mês corrente — `day < closing_day`). ✓ atual
- Cartão fecha 27, vence 03. Compra 28/04 → fatura vence 03/06? Ou 03/05? Usuário diz 03/05.

**Plano:** revisar a função SQL e ajustar se necessário. Pelo exemplo do usuário, `day >= closing_day` deve adicionar **1 mês** (não 2). Conferir e corrigir se houver bug. Adicionar testes mentais em comentário no migration.

## 11) Importação em massa: parcelamento da fatura atual em diante

**Hoje:** importador cria 10x começando do mês 1, mesmo se a fatura já está na parcela 4/10.

**Mudança em `ImportStatementDialog.tsx`:** adicionar campos **"Parcela atual"** e **"Total"** por linha do JSON (`installment_current`, `installment_total`). Gerar apenas as parcelas restantes (da `installment_current` até `installment_total`), uma por mês de fatura, todas com o mesmo `installment_group_id`. Atualizar prompt do Gemini de fatura para extrair "(03/10)" → `installment_current: 3, installment_total: 10`.

## 12) Pagar fatura: lançar só valor + data, sem outros efeitos

**Hoje:** ao pagar, pode estar criando lançamento de fatura na conta + abatendo automaticamente.

**Mudança:**
- `PayInvoiceDialog.tsx`: criar **apenas** uma transação na conta de origem com valor e data informados, `description = "Pagamento Fatura [Cartão] [mês]"`, `is_paid = true`, vinculada via `credit_card_invoice_payments`.
- A "fatura virtual" (consolidada) que aparece em Lançamentos **não deve abater** saldo nenhum. Só os pagamentos reais abatem.
- Adicionar botão **"Pagar fatura"** no item consolidado da fatura em `Transactions.tsx` → redireciona pra `/invoices/[cardId]/[invoiceMonth]` e abre `PayInvoiceDialog`.

## 13) Página da fatura: editar/excluir tudo + pagar múltiplas vezes

**Mudança em `InvoiceDetail.tsx` + `CreditCardInvoices.tsx`:**
- Listar pagamentos de `credit_card_invoice_payments` com botões **Editar** e **Excluir** ao lado de cada um.
- Botão **"Pagar Fatura"** sempre disponível (mesmo que já exista pagamento parcial). Somar pagamentos vs total da fatura, mostrar saldo restante: "Pago R$ 800 de R$ 1.500. Restam R$ 700".
- Permitir pagamentos múltiplos sem fechar a fatura — só marcar como "totalmente paga" quando soma dos pagamentos ≥ total.
- Excluir pagamento → reverter o lançamento na conta de origem.

---

## Arquivos / áreas afetadas

| # | Arquivos / Área |
|---|---|
| 1 | Migration nova; `src/pages/Admin.tsx`; novo `src/contexts/ImpersonationContext.tsx`; layout (banner); hooks de mutation |
| 2 | `src/hooks/useAccountBalances.ts` |
| 3 | `src/components/dashboard/DashboardOverview.tsx` |
| 4 | `supabase/functions/n8n-transaction-handler/index.ts`; memory file |
| 5 | Novo `src/lib/currency.ts`; novo `src/components/ui/currency-input.tsx`; ~10 dialogs |
| 6 | `src/pages/Budgets.tsx` |
| 7 | `src/components/transactions/TransactionDialog.tsx`; `src/pages/InvoiceDetail.tsx` |
| 8 | `src/components/settings/ImportStatementDialog.tsx`; `src/components/invoices/CreditCardInvoices.tsx` |
| 9 | `src/pages/InvoiceDetail.tsx` (invalidate queries) |
| 10 | Migration (revisar `calculate_invoice_date`) |
| 11 | `src/components/settings/ImportStatementDialog.tsx` (+ prompt do Gemini) |
| 12 | `src/components/invoices/PayInvoiceDialog.tsx`; `src/pages/Transactions.tsx`; `useAccountBalances` |
| 13 | `src/pages/InvoiceDetail.tsx`; `src/components/invoices/CreditCardInvoices.tsx`; novo `EditInvoicePaymentDialog` |

## Mudanças de schema (1 migration)

```sql
-- Personal Banker tracking
ALTER TABLE transactions ADD COLUMN acted_by_admin_id uuid;
ALTER TABLE credit_card_invoice_payments ADD COLUMN acted_by_admin_id uuid;

-- Bloqueio de novos admins (apenas 2 e-mails fixos)
CREATE OR REPLACE FUNCTION enforce_admin_whitelist() ...
CREATE TRIGGER ... BEFORE INSERT ON user_roles ...

-- Promover Mylla a admin (se ainda não for)
INSERT INTO user_roles (user_id, role) ...
```

## Ordem de implementação sugerida (3 fases)

**Fase 1 — Fundação (sem quebrar nada):**
- (5) `CurrencyInput` + `formatBRL` aplicado em todo lugar
- (2) Saldo só conta `is_paid = true`
- (3) KPIs do Dashboard só `is_paid = true`
- (6) Filtro Pagos/Pendentes em Budgets
- (7) Unificar dialog editar = criar

**Fase 2 — Faturas:**
- (10) Validar regra de fechamento/vencimento
- (8) Estorno como receita na fatura
- (9) Invalidate queries em InvoiceDetail
- (11) Parcelamento na importação em massa
- (12) Pagar fatura: só valor+data, com redirect
- (13) Editar/excluir pagamentos + múltiplos pagamentos

**Fase 3 — Personal Banker:**
- (1) Migration + bloqueio admins + ImpersonationContext + UI no /admin + propagar nos mutations
- (4) Validar mark_paid do Telegram

## QA obrigatório ao final
1. Login normal cria/edita lançamentos (samuel + outro usuário comum)
2. Personal Banker: Mylla entra em 2 households diferentes, lança em cada e confirma `acted_by_admin_id`
3. Telegram: "comprei 1000 em 10x" + "paguei aluguel" + "paguei luz da cemig 102"
4. Importação fatura: arquivo com estorno + parcelado (3/10)
5. Pagar fatura parcial 2x e conferir saldo restante
6. Editar transação parcelada → propagar categoria
7. Mobile (sidebar collapse + dialogs)

