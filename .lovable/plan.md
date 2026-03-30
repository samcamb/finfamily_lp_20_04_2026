

# Plano: Design UX Consistente + Página Admin

## Resumo

Duas entregas: (1) aplicar a estética dark/gold da Landing Page nas páginas de Auth e Onboarding, e (2) criar uma página `/admin` restrita ao email `samucambui@gmail.com` para gerenciar contas e famílias manualmente.

---

## 1. Design UX Consistente (Auth + Onboarding)

**O que muda:**

- **Auth.tsx**: Fundo dark (`bg-[#0a1120]`), logo horizontal no topo, formulário com card glass escuro, botões gold, tipografia Playfair Display nos títulos. Remover o ícone Wallet genérico.
- **Onboarding.tsx**: Mesmo tratamento visual — fundo escuro, logo, card glass, botão gold.
- **Dashboard e páginas internas**: Estas já usam o design system Shadcn com dark mode via ThemeProvider, então NÃO serão alteradas (a estética dark/gold é só para páginas públicas/pré-login).

**Arquivos alterados:**
- `src/pages/Auth.tsx` — redesign completo do layout visual
- `src/pages/Onboarding.tsx` — redesign completo do layout visual

**Impacto:** Apenas visual. Nenhuma lógica de autenticação ou formulário é alterada.

---

## 2. Página Admin (`/admin`)

**Como funciona:**

- Nova rota `/admin` no `App.tsx`
- A página verifica se o usuário logado tem o email `samucambui@gmail.com`. Se não, redireciona para `/dashboard`.
- A verificação é feita via `useAuth()` pegando `user.email`.

**Funcionalidades da página:**

1. **Listar todas as famílias (households)** — nome, plano, data de criação, status
2. **Listar todos os usuários (profiles)** — nome, email, família vinculada
3. **Autorizar/Bloquear uso** — campo `is_authorized` na tabela `households` (novo campo via migration). Default `true` para não quebrar nada existente.
4. **Alterar plano** — atualizar `plan_tier` do household
5. **Criar família manualmente** — formulário simples (nome, plano)

**Alterações no banco:**
- Migration: adicionar coluna `is_authorized boolean DEFAULT true` na tabela `households`
- Nova edge function `admin-list-users` (usando service role) para listar emails dos usuários (já que `auth.users` não é acessível pelo client)

**Arquivos criados/alterados:**
- `src/pages/Admin.tsx` — página completa com tabelas e ações
- `src/App.tsx` — adicionar rota `/admin`
- `supabase/functions/admin-list-users/index.ts` — edge function para listar usuários com emails
- Migration SQL — adicionar `is_authorized` ao `households`

**Segurança:**
- A edge function valida que o requester é `samucambui@gmail.com` antes de retornar dados
- O frontend faz check do email no client, mas a proteção real está na edge function
- O campo `is_authorized` pode ser usado no `AppLayout` para bloquear acesso de famílias não autorizadas

**Design da página Admin:**
- Mesmo estilo dark/gold das páginas públicas (consistente com a landing)
- Tabelas com Shadcn Table
- Dialogs para editar plano e criar famílias

---

## Detalhes Técnicos

```text
Fluxo de acesso Admin:
  User logado → /admin → check email === samucambui@gmail.com?
    ├─ Sim → Renderiza painel admin
    └─ Não → Redirect /dashboard

Edge Function admin-list-users:
  POST → valida JWT → extrai email → 
    se email !== samucambui@gmail.com → 403
    se ok → query service_role em auth.users + profiles + households
    → retorna lista consolidada
```

