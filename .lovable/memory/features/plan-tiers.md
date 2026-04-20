---
name: Plan Tiers
description: Hierarquia Essential < Direct < Private. Direct+ libera convite de membros e Metas. Private+ libera Milhas.
type: feature
---

## Hierarquia (do mais simples ao mais completo)

1. **Free** — trial de 7 dias após signup (`AppLayout` mostra contador e bloqueia uso após expirar).
2. **Essential** (substitui antigo `pro`) — plano básico pago. Apenas o titular, sem membros adicionais; sem Metas; sem Milhas.
3. **Direct** — plano intermediário. **Libera convite de membros da família** e **Metas Financeiras** (`/goals`). Sem Milhas.
4. **Private** (substitui antigo `master`) — plano top, acesso completo. Libera **Controle de Milhas** (`/milhas`) e tudo dos planos abaixo.
5. **Master** — legado, equivale a Private para todos os gates.

Mapeamento legado: valores `pro`/`master` ainda existem no enum por compatibilidade. Componentes tratam ambos.

## Gates por funcionalidade

| Feature | Plano mínimo | Onde |
|---|---|---|
| Trial 7 dias | Free | `AppLayout.tsx` |
| Convite de membros | Direct | `HouseholdSettings.tsx` |
| Metas Financeiras | Direct | `Goals.tsx`, `AppSidebar.tsx` (badge) |
| Milhas | Private | `Milhas.tsx`, `AppSidebar.tsx` (badge) |

## Admin
Apenas super-admins (samucambui, mylla) podem alterar `plan_tier` de qualquer família via `/admin`.
Admins comuns (role `admin`) só veem a própria família e não alteram plano.
