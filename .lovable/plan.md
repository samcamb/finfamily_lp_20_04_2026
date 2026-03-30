

# Plano: Criar Conta de Cliente Direto pelo Admin

## Problema
O email de confirmação não está sendo enviado, e você precisa criar contas para clientes na hora, sem depender de confirmação por email.

## Solução
Adicionar uma action `create_user` na edge function `admin-list-users` que usa `adminClient.auth.admin.createUser()` com `email_confirm: true` (marca email como já confirmado). Isso cria o usuário, o perfil (via trigger existente), vincula à família e atribui o role — tudo em um passo.

No Admin, adicionar um novo dialog "Criar Conta" com campos: nome, email, senha, família (select das existentes ou criar nova).

## Alterações

### 1. Edge Function — nova action `create_user`

**Arquivo:** `supabase/functions/admin-list-users/index.ts`

Recebe: `email`, `password`, `first_name`, `household_id`, `role` (default `admin`)

Executa:
1. `adminClient.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name } })` — cria usuário com email já confirmado
2. `adminClient.from("profiles").update({ household_id, first_name }).eq("id", newUser.id)` — vincula à família
3. `adminClient.from("user_roles").insert({ user_id: newUser.id, role })` — atribui role

Retorna: `{ user: { id, email }, success: true }`

### 2. Admin UI — novo dialog "Criar Conta"

**Arquivo:** `src/pages/Admin.tsx`

- Botão "Criar Conta" ao lado de "Nova Família"
- Dialog com campos: Nome, Email, Senha, Família (dropdown das existentes), Role (admin/parent/member/child)
- Após criar, exibe confirmação com email e senha para o cliente digitar na tela de login
- Atualiza a lista de usuários automaticamente

### Fluxo
```text
Admin clica "Criar Conta"
  → Preenche nome, email, senha, seleciona família
  → Edge function cria user com email confirmado
  → Vincula à família e atribui role
  → Dialog mostra "Conta criada! Email: X, Senha: Y"
  → Cliente faz login normalmente em /auth
```

## Arquivos alterados
- `supabase/functions/admin-list-users/index.ts` — nova action
- `src/pages/Admin.tsx` — novo dialog + botão

