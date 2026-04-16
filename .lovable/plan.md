

# Plano: Corrigir Acesso para Role `parent` e Telegram Opcional

## Problemas Identificados

1. **Erro ao criar contas bancárias/cartões/carteira**: A policy de UPDATE na tabela `households` exige `has_role(auth.uid(), 'admin')`. Como novos usuários são `parent`, não conseguem salvar salário nem atualizar household — e isso bloqueia operações dependentes.

2. **Telegram não é obrigatório**: O sidebar já usa `profile?.first_name || "Usuário"` como fallback. O alerta do Telegram é apenas um aviso que pode ser dispensado. Não há erro real por falta de Telegram — o erro é o RLS bloqueando operações.

3. **Funções do dia a dia que exigem `admin` (precisam virar `is_parent_or_admin`):**
   - `households` UPDATE → impede salvar salário, nome da família
   - `invites` INSERT/DELETE/UPDATE → impede convidar membros (só admin consegue)

## Correções

### Migration SQL — Atualizar RLS policies

```sql
-- 1. Households UPDATE: permitir parent também
DROP POLICY IF EXISTS "Admins can update their household" ON public.households;
CREATE POLICY "Parents and admins can update their household"
ON public.households FOR UPDATE TO authenticated
USING (id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));

-- 2. Invites INSERT: permitir parent
DROP POLICY IF EXISTS "Admins can create invites for their household" ON public.invites;
CREATE POLICY "Parents can create invites for their household"
ON public.invites FOR INSERT TO authenticated
WITH CHECK (household_id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));

-- 3. Invites DELETE: permitir parent
DROP POLICY IF EXISTS "Admins can delete invites in their household" ON public.invites;
CREATE POLICY "Parents can delete invites in their household"
ON public.invites FOR DELETE TO authenticated
USING (household_id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));

-- 4. Invites UPDATE: permitir parent
DROP POLICY IF EXISTS "Admins can update invites in their household" ON public.invites;
CREATE POLICY "Parents can update invites in their household"
ON public.invites FOR UPDATE TO authenticated
USING (household_id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));
```

### `supabase/functions/admin-list-users/index.ts`
- Corrigir `err.message` → `(err as Error).message` (build error)

### `src/components/layout/AppLayout.tsx`
- Adicionar contagem de dias restantes do trial quando `plan_tier === 'free'` e trial NÃO expirou:
  - Banner discreto: "Teste gratuito: X dias restantes"

### `src/pages/NewAccount.tsx`
- Confirmar que role é `parent` (já está) e corrigir `onConflict` para `'user_id'` se necessário

## Arquivos Alterados

| Arquivo | Ação |
|---------|------|
| Migration SQL | Atualizar 4 policies (households + invites) de admin → is_parent_or_admin |
| `supabase/functions/admin-list-users/index.ts` | Fix TypeScript `unknown` error |
| `src/components/layout/AppLayout.tsx` | Mostrar dias restantes do trial |

## O que NÃO muda
- Nenhuma funcionalidade existente do sistema
- TelegramAlert continua como aviso opcional (já funciona com dismiss)
- Sidebar já mostra nome do usuário sem Telegram

