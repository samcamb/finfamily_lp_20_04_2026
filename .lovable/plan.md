

# Plano: Controle de Planos, Roles e Acesso por Plano

## Resumo

1. Novos usuários criados em `/novo` recebem role `parent` (não `admin`)
2. Admin panel permite editar role de cada usuário
3. Novo plano `master` no enum `plan_tier`
4. Free = 7 dias de teste, depois bloqueia com popup de contato ao suporte
5. Pro = sem adicionar membros (botão upgrade para Master)
6. Master = tudo liberado
7. Badge do plano no sidebar junto ao nome do usuário
8. Admin panel permite alterar plano da família

## Alterações no Banco de Dados

**Migration**: Adicionar `master` ao enum `plan_tier`:
```sql
ALTER TYPE public.plan_tier ADD VALUE IF NOT EXISTS 'master';
```

## Alterações no Código

### 1. `src/pages/NewAccount.tsx`
- Linha 84: Trocar `role: 'admin'` por `role: 'parent'`
- Atualizar RLS policy para permitir self-insert de `parent` (já permite `admin` e `member`, adicionar `parent`)

### 2. Migration RLS: Permitir self-insert de `parent`
```sql
DROP POLICY IF EXISTS "Users can insert their own role on signup" ON public.user_roles;
CREATE POLICY "Users can insert their own role on signup"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid() AND role IN ('admin'::app_role, 'member'::app_role, 'parent'::app_role)
);
```

### 3. `src/pages/Admin.tsx`
- Na tabela de Usuários, trocar badge estático por `<Select>` com opções de role (admin, parent, member, child)
- Chamar edge function com nova action `update_role`
- Na tabela de Famílias, adicionar opção `master` no Select de plano

### 4. `supabase/functions/admin-list-users/index.ts`
- Adicionar action `update_role` que recebe `user_id` e `role`, faz delete + insert na `user_roles`

### 5. `src/hooks/useHousehold.ts`
- Atualizar tipo `Household` para incluir `plan_tier: 'free' | 'pro' | 'master'`
- Adicionar campo `created_at` ao tipo para calcular trial de 7 dias

### 6. `src/components/layout/AppSidebar.tsx`
- Importar `useHousehold` e `Badge`
- Ao lado do nome do usuário, exibir badge com o plano (`Free`, `Pro`, `Master`)
- Cores: Free = slate, Pro = blue, Master = gold

### 7. `src/components/layout/AppLayout.tsx` (Bloqueio Free expirado)
- Importar `useHousehold`
- Se `plan_tier === 'free'` e household foi criado há mais de 7 dias, renderizar popup/overlay bloqueando o app com mensagem "Período de teste expirado. Entre em contato com o Suporte."
- Não alterar nenhuma outra funcionalidade

### 8. `src/components/settings/HouseholdSettings.tsx` (Restrição Pro)
- Importar `useHousehold`
- Se `plan_tier === 'pro'`, esconder botão de convidar membros e mostrar botão "Upgrade para Master" com mensagem de contato
- Se `plan_tier === 'master'`, manter tudo liberado

## Arquivos Alterados

| Arquivo | Ação |
|---------|------|
| Migration SQL | Adicionar `master` ao enum + atualizar RLS policy |
| `src/pages/NewAccount.tsx` | Role `parent` ao invés de `admin` |
| `src/pages/Admin.tsx` | Select de role por usuário + opção `master` no plano |
| `supabase/functions/admin-list-users/index.ts` | Action `update_role` |
| `src/hooks/useHousehold.ts` | Tipo atualizado com `master` e `created_at` |
| `src/components/layout/AppSidebar.tsx` | Badge do plano |
| `src/components/layout/AppLayout.tsx` | Bloqueio trial expirado |
| `src/components/settings/HouseholdSettings.tsx` | Restrição Pro (sem membros) |

## O que NÃO muda

- Nenhuma funcionalidade existente do sistema
- Nenhum fluxo de transação, fatura, ou dashboard
- Apenas controle de acesso e visibilidade por plano

