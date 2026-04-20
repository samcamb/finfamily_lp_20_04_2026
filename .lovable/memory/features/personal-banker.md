---
name: Personal Banker (super-admin impersonation)
description: Super-admins can act inside any household; every write records acted_by_admin_id and shows a badge
type: feature
---

Two super-admin emails (`samucambui@gmail.com`, `mylla@myllamagalhaes.com.br`) are recognized via the `is_super_admin(uuid)` SQL function and a `SUPER_ADMIN_EMAILS` const in `AuthContext`.

**Impersonation:** the `/admin` page shows an "Entrar como" button per household. Clicking it stores `{ householdId, householdName }` in `localStorage` (`pb_active_household`) via `ImpersonationContext` and clears the React Query cache. A yellow `<ImpersonationBanner />` sits at the top of `AppLayout` while active, with an "Sair do modo banker" button.

**Effective household:** `useEffectiveHousehold()` returns:
- `effectiveHouseholdId` — `activeHouseholdId` when impersonating, else `profile.household_id`
- `actedByAdminId` — `user.id` when impersonating, else `null`
- `effectiveProfileId` — `null` when impersonating (no profile in target household), else `profile.id`

All household-scoped hooks read from `effectiveHouseholdId`. All create/update mutations stamp `acted_by_admin_id = actedByAdminId`. Affected tables (each has the column): `transactions`, `recurring_transactions`, `financial_goals`, `credit_card_invoice_payments`, `bank_accounts`, `credit_cards`, `wallets`, `categories`, `category_budgets`, `invites`, `payment_method_permissions`, `goal_fund_sources`.

**RLS:** every audited table has a `Super admins full access` policy `USING (is_super_admin(auth.uid()))` that bypasses household checks. `get_user_household_id` is unchanged so non-admin behavior is preserved.

**UI badge:** `<PersonalBankerBadge actedByAdminId={...} />` (yellow, shield icon) is rendered in `TransactionList`, `InvoiceDetail` (transactions and payments), and other screens that display creator info.

**Telegram (`n8n-transaction-handler`):** unchanged — bot-created transactions are owned by the user, never tagged as Personal Banker.
