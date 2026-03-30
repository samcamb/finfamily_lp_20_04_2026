

# Plano: Criar Família + Convite por Email no Admin

## Resumo

Ao criar uma família no painel admin, você poderá informar o email do responsável (pai/mãe). O sistema criará a família, gerará um convite na tabela `invites` e enviará as instruções de acesso por email (ou exibirá o código de convite para copiar).

## O que muda

### 1. Dialog "Nova Família" — adicionar campo de email

O dialog de criação de família no Admin ganha um campo **Email do responsável**. Ao criar, além de inserir o household, o sistema também cria um registro na tabela `invites` com o código de convite vinculado àquela família.

**Arquivo:** `src/pages/Admin.tsx`
- Novo campo `newHouseholdEmail` no dialog
- Após criar a família, exibir o código de convite gerado para copiar

### 2. Edge Function — action `create_household` com convite

A edge function `admin-list-users` será atualizada para aceitar um `email` opcional no action `create_household`. Se informado, ela:
1. Cria o household
2. Gera um código de 8 caracteres
3. Insere na tabela `invites` (status pending, expires_at +30 dias)
4. Retorna o household + o código do convite

**Arquivo:** `supabase/functions/admin-list-users/index.ts`

### 3. Exibição do código após criação

Após criar a família com email, o dialog mostra o código do convite com botão de copiar — igual ao `InviteMemberDialog` existente. Você copia e envia ao cliente via WhatsApp/email manualmente.

**Sobre envio automático de email:** O projeto não tem infraestrutura de email configurada. Para enviar emails automáticos precisaríamos configurar um domínio de email. Por ora, a abordagem prática é gerar o código e você copiar/enviar manualmente. Se quiser, podemos configurar emails em um próximo passo.

## Impacto

- **Tabela `invites`**: apenas inserção de novos registros (sem alteração de schema)
- **Tabela `households`**: sem alteração
- **Fluxo existente**: o código de convite gerado funciona com o sistema de signup atual — o responsável usa o código ao criar a conta e é vinculado automaticamente à família
- **RLS**: a edge function usa `service_role`, então não há problema com políticas

## Detalhes Técnicos

```text
Admin cria família:
  Nome + Email + Plano
       ↓
  Edge Function (service_role):
    1. INSERT households → household_id
    2. Gera código 8 chars
    3. INSERT invites (email, code, household_id, invited_by=admin, expires_at=+30d)
    4. Retorna { household, invite_code }
       ↓
  Dialog exibe código com botão "Copiar"
       ↓
  Admin envia código ao cliente via WhatsApp/email
       ↓
  Cliente acessa /auth → "Criar conta" → cola o código → é vinculado à família
```

