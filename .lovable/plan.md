

# Plano: Fase 3 — Personal Banker

## Regra obrigatória
Antes de cada mudança, mapear todos os pontos do sistema que tocam a funcionalidade e validar que nada existente quebra. Após implementar, listar onde foi testado.

---

## Decisões aprovadas

1. **Super-admins**: 2 emails fixos no banco — `samucambui@gmail.com` e `mylla@myllamagalhaes.com.br`. Identificados via função `is_super_admin(_user_id)` que checa o email em `auth.users`.
2. **UX**: página `/admin` com botão "Entrar como" em cada household. Define um override em `localStorage`. Banner amarelo persistente em todo o app: "Atuando como Personal Banker em [Household X] · [Sair]".
3. **Auditoria**: coluna `acted_by_admin_id` em **todas as tabelas com criação/edição feita pelo usuário**: `transactions`, `recurring_transactions`, `financial_goals`, `credit_card_invoice_payments`, `bank_accounts`, `credit_cards`, `wallets`, `categories`, `category_budgets`, `invites`, `payment_method_permissions`, `goal_fund_sources`. Em UI: badge "Personal Banker" ao lado do criador.
4. **Escopo**: tudo que um `parent` faz. RLS abre acesso total à household impersonada.

---

## 1) Migration: schema + RLS + funções

### a) Função `is_super_admin`
```sql
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = _user_id
      AND lower(email) IN ('samucambui@gmail.com','mylla@myllamagalhaes.com.br')
  )
$$;
```

### b) Coluna `acted_by_admin_id` em todas as tabelas listadas
```sql
ALTER TABLE public.transactions ADD COLUMN acted_by_admin_id uuid REFERENCES auth.users(id);
-- ... idem para as outras 11 tabelas
```

### c) Atualizar `get_user_household_id` e RLS
- **Não** mexer na função `get_user_household_id` (mantém o household real do user).
- Adicionar **policies adicionais** em todas as tabelas com `household_id`: super-admin pode SELECT/INSERT/UPDATE/DELETE em **qualquer** household.

```sql
-- Exemplo aplicado a TODAS as tabelas com household_id:
CREATE POLICY "Super admins full access" ON public.transactions
  FOR ALL TO authenticated
  USING (is_super_admin(auth.uid()))
  WITH CHECK (is_super_admin(auth.uid()));
```

Tabelas que recebem essa policy:
`transactions`, `recurring_transactions`, `financial_goals`, `credit_card_invoice_payments`, `bank_accounts`, `credit_cards`, `wallets`, `categories`, `category_budgets`, `invites`, `payment_method_permissions`, `goal_fund_sources`, `households`, `profiles`, `user_roles`.

### d) Garantir os 2 super-admins têm role `admin`
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users
WHERE lower(email) IN ('samucambui@gmail.com','mylla@myllamagalhaes.com.br')
ON CONFLICT DO NOTHING;
```

---

## 2) Frontend: contexto de impersonation

### a) Novo `ImpersonationContext`
- Hook `useImpersonation()` retorna `{ activeHouseholdId, activeHouseholdName, isImpersonating, enter(householdId, name), exit() }`.
- Estado em `localStorage` (`pb_active_household`).
- Provider envolvendo `App.tsx`.

### b) Atualizar `useAuth`
- Adicionar `isSuperAdmin` (consulta a `is_super_admin` via RPC ou checa email no client).
- Adicionar `effectiveHouseholdId` = `activeHouseholdId ?? profile.household_id`.

### c) Refatorar **TODOS os hooks que usam `profile.household_id`** para usar `effectiveHouseholdId`:
- `useTransactions`, `useAllTransactions`, `usePendingTransactions`, `useAccountBalances`, `useCategories`, `useCategoryBudgets`, `useCreditCardInvoices`, `useFinancialGoals`, `useHousehold`, `useInvites`, `useMembers`, `usePaymentMethods`, `useRecurringTransactions`, `useTransfers`, `usePermissions`, `useUserRoles`.
- Centralizar via novo hook `useEffectiveHouseholdId()` que substitui `profile?.household_id` em queries.

### d) Em **todos os mutations de criação**: setar `acted_by_admin_id` quando `isImpersonating`:
```ts
acted_by_admin_id: isImpersonating ? user.id : null
```
Aplica-se a: `useTransactions.create/update`, `useTransfers.create`, `useRecurringTransactions.*`, `useFinancialGoals.*`, `useCreditCardInvoices.payInvoice/edit`, `useCategoryBudgets.*`, `useCategories.*`, `usePaymentMethods.*`, `useInvites.create`, `usePermissions.create`, importador `ImportStatementDialog`.

---

## 3) UI: página /admin (atualizar)

- Adicionar botão "Entrar como" em cada household listada (visível só para super-admins).
- Ao clicar: chama `impersonation.enter(householdId, name)` + redireciona pra `/dashboard`.
- React Query: `queryClient.invalidateQueries()` (geral) para recarregar tudo com o novo household.

## 4) Banner persistente no AppLayout

- Componente `<ImpersonationBanner />` renderizado no topo do `AppLayout` quando `isImpersonating`.
- Texto: `"Atuando como Personal Banker em [Nome da Household]"` + botão `Sair do modo banker`.
- Estilo: `bg-warning text-warning-foreground`, sticky, abaixo do header.

## 5) Badge "Personal Banker" na UI

- Em `TransactionList.tsx`: ao lado do nome do criador, se `transaction.acted_by_admin_id` não-nulo, mostrar badge "Personal Banker" com tooltip do nome real do admin.
- Idem em `InvoiceDetail.tsx` (lista de pagamentos), `Forecast` (recorrências), `Goals` (criadas).

## 6) Edge function: `n8n-transaction-handler`

- Não muda. Telegram já não é "personal banker" — é o próprio dono lançando via bot.

---

## Arquivos / áreas afetadas

| Categoria | Arquivos |
|---|---|
| Migration | 1 SQL grande (função + colunas + policies + roles seed) |
| Context | `src/contexts/ImpersonationContext.tsx` (novo), `src/contexts/AuthContext.tsx` (adicionar `isSuperAdmin`) |
| Hook utilitário | `src/hooks/useEffectiveHouseholdId.ts` (novo) |
| Hooks refatorados | 17 hooks listados acima |
| UI | `src/pages/Admin.tsx` (botão), `src/components/layout/AppLayout.tsx` (banner), `src/components/layout/ImpersonationBanner.tsx` (novo) |
| Badge | `src/components/transactions/TransactionList.tsx`, `src/pages/InvoiceDetail.tsx`, `src/pages/Forecast.tsx`, `src/pages/Goals.tsx` |
| App | `src/App.tsx` (envolver com `<ImpersonationProvider>`) |
| Memory | `mem://features/personal-banker` (novo) + atualizar `mem://index.md` Core |

## Ordem de execução

1. **Migration**: função `is_super_admin` + colunas `acted_by_admin_id` em 12 tabelas + policies de super-admin em 15 tabelas + seed de roles
2. `ImpersonationContext` + `useEffectiveHouseholdId`
3. Atualizar `AuthContext` com `isSuperAdmin`
4. Envolver `App.tsx` com provider
5. Refatorar 17 hooks pra usar `effectiveHouseholdId` + setar `acted_by_admin_id` em mutations
6. `Admin.tsx`: botão "Entrar como"
7. `AppLayout.tsx` + `ImpersonationBanner.tsx`
8. Badge "Personal Banker" nas 4 telas
9. Memory + index

## QA obrigatório (validação completa do sistema)

1. **Login normal samuel** → cria/edita transação na própria household → `acted_by_admin_id` = NULL ✓
2. **Login normal não-admin** → tudo funciona igual, `Entrar como` não aparece em /admin ✓
3. **Login mylla → /admin → Entrar como Household X** → banner aparece, `/dashboard` mostra dados da X
4. **Mylla impersonada → criar transação** → grava com `acted_by_admin_id = mylla.id` e `created_by_profile_id = profile dela na household original` (ou NULL)
5. **Mylla impersonada → pagar fatura** → registra `acted_by_admin_id`
6. **Mylla impersonada → importar fatura** → todas as transações têm `acted_by_admin_id`
7. **Voltar pra própria household** (Sair do modo banker) → banner some, dados voltam ao normal
8. **Mylla entra em 2 households diferentes em sequência** → cada lançamento fica na household correta
9. **Lançamento criado por banker aparece com badge "Personal Banker"** em Transações, Invoice, Forecast, Goals
10. **Login Ludmila (parent normal)** → vê transação criada pelo banker com badge mas NÃO consegue mudar o `acted_by_admin_id` (RLS protege)
11. **Mobile (375px)**: banner não quebra layout, botão "Sair" acessível
12. **Telegram bot Ludmila**: continua funcionando, transação vai pra household dela, sem `acted_by_admin_id`
13. **Faturas (Fase 2)**: regra de fechamento/vencimento continua funcionando após migration

## O que NÃO muda
- Schema de `auth` (Supabase reservado)
- Edge function n8n
- Fluxo Telegram
- RLS já existente (apenas adiciona policies novas)
- Lógica de saldo, fatura, transferências

## Riscos e mitigações
- **Risco**: hook esquecer de usar `effectiveHouseholdId` → vazamento entre households. **Mitigação**: lista exaustiva de 17 hooks, grep no fim para validar.
- **Risco**: super-admin sem profile na household-alvo quebra `created_by_profile_id`. **Mitigação**: deixar `created_by_profile_id` como NULL quando `isImpersonating` (UI mostra "Personal Banker" no lugar).
- **Risco**: invalidação de queries não recarregar tudo. **Mitigação**: `queryClient.clear()` ao trocar de household.

