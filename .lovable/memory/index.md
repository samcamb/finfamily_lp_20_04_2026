# Memory: index.md
Updated: now

# Project Memory

## Core
SaaS Gestão Financeira Mobile-First (Lovable Cloud, Supabase, Shadcn, Tailwind, React Query).
RLS isolates all data by `household_id`.
Minimalist UX (Organizze-inspired): 'Visão Geral' (Dashboard), 'Lançamentos' (Transactions).
Auth: `/auth` is login-only. `/novo` handles automated onboarding (creates household, parent profile, categories, budgets).
Roles: `admin`, `parent`, `child`, `member`. New signups get `parent` role. Children only see owned wallets or permitted payment methods.
Plans hierarchy (simples → completo): Essential < Direct < Private. Convite de membros liberado a partir de Direct. Free = trial 7 dias. Master = legado/full.
Super-admins (samucambui@gmail.com, mylla@myllamagalhaes.com.br) acessam todas as famílias. Admins comuns (role `admin`) só acessam a própria família via `/admin`.
Net Worth = Assets (banks, wallets, goals, categories with asset_type='asset') - Liabilities (unpaid invoices, asset_type='liability').
Credit card transactions affect cash flow on `invoice_date` (auto via SQL trigger), not purchase date. Budgets/Reports/Lançamentos filter by `invoice_date`. `/invoices` still uses `date`.
Public pages: Dark & Gold (`#0a1120`, Playfair Display). Internal app: standard Shadcn dark theme. Página `/admin` usa tokens semânticos (claro/escuro automático).
**REGRA OBRIGATÓRIA**: antes de cada mudança, mapear todos os pontos do sistema que tocam a funcionalidade e validar que nada existente quebra. Após implementar, listar onde foi testado.

## Memories
- [Households Data Model](mem://data-model/households) — Household authorization and monthly salary planning
- [Profiles Data Model](mem://data-model/profiles) — User profile mapping to household and Telegram chat ID
- [Categories](mem://data-model/categories) — Categories with income/expense types and asset classification
- [Category Budgets](mem://data-model/category-budgets) — Monthly spending limits per category
- [Transactions Data Model](mem://data-model/transactions) — Core transaction schema, transfers, and payment states
- [Recurring Transactions](mem://data-model/recurring-transactions-v4) — Parent records for generating future transactions
- [Bank Accounts](mem://data-model/bank-accounts) — Bank accounts schema with balance reference date
- [Credit Cards](mem://data-model/credit-cards) — Credit cards schema with limits, closing and due days
- [Wallets](mem://data-model/wallets) — Physical wallets schema supporting child ownership
- [Financial Goals](mem://data-model/financial-goals) — Financial goals schema with target amounts and deadlines
- [Goal Fund Sources](mem://data-model/goal-fund-sources-v2) — Linking financial goals to specific bank accounts or wallets
- [Invites Data Model](mem://data-model/invites) — Invite codes schema for household members
- [Payment Method Permissions](mem://data-model/payment-method-permissions) — Granular access control schema for children
- [Auth Access Control](mem://features/auth/access-control) — Separation of login (/auth) and signup flows
- [Automated Onboarding](mem://features/auth/automated-onboarding) — Automated setup of household and default categories on signup
- [Admin Access Control](mem://features/admin/access-control) — Superadmin panel capabilities and manual user creation
- [Plan Tiers](mem://features/plan-tiers) — Essential < Direct < Private hierarchy. Direct+ libera convite de membros.
- [Global Telegram Alert](mem://features/global-alert/telegram-connection) — Persistent UI alert to connect Telegram account
- [Telegram Edge Function](mem://features/telegram-integration/edge-function-connect) — Webhook logic to link Telegram user to system profile
- [N8N Handler Comprehensive](mem://features/telegram-integration/n8n-handler-comprehensive) — Full capabilities of the Telegram n8n transaction bot
- [Changing Telegram Bot](mem://features/telegram-integration/changing-bot) — Checklist para trocar o bot do Telegram (frontend + n8n)
- [Invite System](mem://features/invite-system) — Flow for inviting users to join an existing household
- [Payment Methods Management](mem://features/payment-methods) — System for managing banks, credit cards, and wallets
- [Transfer Logic](mem://features/transactions-page/transfer-logic) — Moving funds between accounts without affecting income/expense
- [Telegram Receipt URL](mem://features/transactions-page/receipt-url-telegram) — Storing and opening Telegram smart links as receipts
- [Credit Card Invoice Date](mem://features/transactions-page/credit-card-invoice-date) — Card spend lands on cash-out date via invoice_date trigger and consolidation
- [Invoice Management](mem://features/credit-card-invoice-management) — Grouped credit card invoice view by period
- [Pay Invoice Functionality](mem://features/credit-card-invoice-management/pay-invoice-functionality) — Flow to pay card invoices via account transfer
- [Restricted Payment Flow](mem://features/invoices/payment-flow-restricted-v2) — Card items must be paid via invoice flow, not individually
- [Granular Permissions UI](mem://features/user-management/granular-payment-method-permissions) — Managing view/transact permissions for kids
- [Forecast Budgeting](mem://features/forecast/comprehensive-v3) — Annual budget projection, recurrences, and cascaded changes
- [Yearly Recurrence Copy](mem://features/forecast/yearly-copy-v2) — Copy recurring transactions to next year with percentage adjustment
- [Recurrence Generation Window](mem://features/forecast/recurring-generation-window) — Generation of recurrences up to Dec of current/next year
- [Salary Budget Calculator](mem://features/categories/salary-budget-calculator) — Auto-calculating category budgets based on planned salary
- [Net Worth Logic](mem://features/dashboard/net-worth-logic) — Net worth calculation using asset/liability classification
- [User Roles Hierarchy](mem://architecture/security/user-roles-hierarchy) — Role levels and admin capabilities
- [Public Pages Theme](mem://style/public-pages-theme) — Dark & Gold aesthetic for public pages vs internal app
- [Branding Assets](mem://style/branding-assets) — Proper usage of horizontal vs square logos
