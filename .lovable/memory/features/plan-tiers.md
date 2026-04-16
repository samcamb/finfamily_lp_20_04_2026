---
name: Plan Tiers
description: Os 4 níveis de plano do FinFamily — Free, Essential, Direct e Private — com gating de funcionalidades
type: feature
---

Planos disponíveis (enum `plan_tier` no banco):

- **Free** — 7 dias de trial (`AppLayout` mostra contador e bloqueia uso após expirar). Funcionalidades básicas.
- **Essential** (substitui antigo `pro`) — sem limite de tempo; sem membros adicionais; sem Metas; sem Milhas.
- **Direct** — libera **Metas Financeiras** (`/goals`). Sem membros adicionais; sem Milhas.
- **Private** (substitui antigo `master`) — libera **convite de membros** (parents, children, etc.) e **Controle de Milhas** (`/milhas`).

Mapeamento legado: valores antigos `pro`/`master` ainda existem no enum por compatibilidade. Toda família foi migrada (`pro→essential`, `master→private`). Componentes tratam ambos.

Locais que aplicam o gating:
- `AppSidebar.tsx` — badges "Direct" em Metas e "Private" em Milhas quando o plano não cobre.
- `Goals.tsx` — bloqueia acesso e mostra tela de upgrade se plano < Direct.
- `Milhas.tsx` — página inteira é "em desenvolvimento".
- `HouseholdSettings.tsx` — botão "Convidar" só ativo no Private.
- `Admin.tsx` — selects com os 4 novos valores.

Trial: ainda usa `plan_tier === 'free'` em `AppLayout`.
