

# Plano: Correções de Admin, Plano e Telegram

## Regra obrigatória (permanente)
Antes de cada mudança, mapear todos os pontos do sistema que tocam a funcionalidade e validar que nada existente quebra. Após implementar, listar onde foi testado. Esta regra fica registrada em memory permanente (`mem://core` no índice).

---

## Diagnósticos

**Problema 1** — Não há entrada para `/admin` na UI. Acesso só via URL.

**Problema 2** — `samuelcambui@gmail.com` não consegue entrar em `/admin` porque:
- O frontend (`AuthContext`) já reconhece os 2 emails certos: `samucambui@gmail.com` e `mylla@myllamagalhaes.com.br`. **`samuelcambui` (com "el") não está na lista** e nunca esteve — é uma conta diferente.
- Confirmado no banco: `samucambui@gmail.com` tem role `admin` na família "Rubbo Almeida" (plano direct), e `samuelcambui@gmail.com` é outra conta separada.
- Adicionalmente: a edge function `admin-list-users` só aceita `samucambui@gmail.com` (constante `ADMIN_EMAIL`). Mylla não consegue carregar dados, mesmo conseguindo passar pela barreira do frontend.
- **Decisão do usuário**: "Todos Admin e somente os admin podem acessar". Vamos trocar a regra: qualquer usuário com role `admin` na tabela `user_roles` pode entrar em `/admin`. Os 2 super-admins fixos (`samucambui` e `mylla`) continuam tendo acesso a TODAS as famílias (impersonation, criar/deletar família, deletar usuário). Admins comuns só veem/gerenciam a própria família.

**Problema 3** — Convidar membros está travado em `plan_tier === 'private' || 'master'` (HouseholdSettings linha 140). `samucambui@gmail.com` está como `direct`, então o botão fica bloqueado — comportamento **correto** segundo o memory `plan-tiers` ("Private libera convite de membros"). O usuário acha que Direct deveria liberar. **Decisão necessária**: confirmar se Direct passa a liberar convites OU se o entendimento atual (só Private libera) está mantido. → vou perguntar.

**Problema 4** — Trocar bot do Telegram: bot name está hardcoded em `TelegramAlert.tsx` (`FinFamilyAIBot`). O webhook real é gerenciado no n8n (não no nosso código). Para trocar, preciso: (a) novo username do bot, (b) novo `N8N_WEBHOOK_SECRET` (se mudar), (c) nova URL do webhook do n8n (se aplicável). Vou documentar isso e mover o nome do bot para uma constante central.

**Problema 5** — Desconectar Telegram: hoje não há botão. Basta fazer `UPDATE profiles SET telegram_chat_id = NULL`. Vou adicionar botão "Desconectar Telegram" em `ProfileSettings`.

---

## Pergunta antes de implementar

Vou perguntar antes de codar (item 3 muda regra de negócio): se o plano Direct deve liberar membros adicionais ou se Private continua sendo o único que libera. Isso afeta `HouseholdSettings`, `AppSidebar` (badges) e o memory `plan-tiers`.

---

## Solução

### 1) Entrada discreta para `/admin` em Configurações
- `src/pages/Settings.tsx`: no rodapé da página, abaixo do `<Tabs>`, link de texto pequeno cinza claro "Admin" visível apenas se `isSuperAdmin || hasRole('admin')`. Sem ícone chamativo.

### 2) Tema claro na página Admin
- `src/pages/Admin.tsx`: trocar paleta `#0a1120`/`#0d1829`/branco/dourado por tokens semânticos (`bg-background`, `text-foreground`, `border-border`, `card`, `primary`). Manter o ícone `Shield` no header. Resultado: aparência clara/clean compatível com o tema do app (respeita dark/light mode do usuário).

### 3) Acesso ampliado a `/admin`
- `AuthContext`: manter `isSuperAdmin` (apenas os 2 emails) **e** adicionar `isAdmin` (qualquer um com role `admin` em `user_roles`). Hook `useUserRoles` ou query direta de `has_role(auth.uid(), 'admin')`.
- `Admin.tsx`: permitir acesso se `isAdmin || isSuperAdmin`. Para admins comuns (não super), a tela mostra **apenas a própria família** e os usuários dela. Botão "Entrar como" e criação/listagem de outras famílias só para super-admins.
- `admin-list-users` edge function: trocar `ADMIN_EMAIL` fixo por validação dinâmica:
  - Super-admin (2 emails fixos) → recebe tudo + pode `update_household`/`create_household`/`update_role`/`create_user`/`delete_household`/`delete_user`/`impersonate` em qualquer família.
  - Admin comum → recebe apenas a própria família + membros + roles dela. Pode `update_role`/`create_user` somente dentro do próprio household. Não pode deletar família.

### 4) Ação: deletar usuário e família (super-admin)
- Edge function: novas actions `delete_user` (chama `auth.admin.deleteUser` — cascade vai limpar profile e dados via RLS-bypass) e `delete_household` (deleta households + cascade nas tabelas filhas; verificar primeiro com `SELECT count` se tem dados).
- Adicionar policy `DELETE` em `households` (hoje a tabela não permite delete) restrita a `is_super_admin(auth.uid())` via migration.
- UI Admin: ícones de lixeira nas tabelas Famílias e Usuários, com `AlertDialog` de confirmação dupla ("Digite o nome para confirmar").

### 5) Auditoria de gates de plano (resposta ao item 3 do usuário)
Tabela completa dos pontos que aplicam restrição de plano:

| Local | Restrição atual | OK? |
|---|---|---|
| `AppSidebar.tsx` — Metas | bloqueia se não Direct/Private/master | ✓ correto |
| `AppSidebar.tsx` — Milhas | bloqueia se não Private/master | ✓ correto |
| `Goals.tsx` — página | bloqueia se não Direct/Private/master | ✓ correto |
| `Milhas.tsx` — página | em desenvolvimento | ✓ |
| `HouseholdSettings.tsx` — Convidar | bloqueia se não Private/master | **dúvida**: Direct deveria liberar? |
| `AppLayout.tsx` — trial 7 dias | só plano `free` | ✓ correto |
| `Admin.tsx` — selects | mostra os 4 valores | ✓ correto |

→ Após resposta da pergunta, ajusto `HouseholdSettings` se necessário.

### 6) Trocar bot do Telegram (resposta ao item 4)
- Mover `TELEGRAM_BOT_NAME` para `src/lib/constants.ts` (única fonte da verdade no frontend).
- Documentar no memory `mem://features/telegram-integration/changing-bot.md` o checklist completo: o que o usuário precisa me passar:
  1. Novo username do bot (sem `@`).
  2. Novo BOT TOKEN (vai pro n8n, não pro nosso projeto — n8n faz a API call, nosso código só recebe webhook).
  3. Se mudar o secret do webhook → novo valor pro `N8N_WEBHOOK_SECRET`.
  4. Apontar o novo bot pra mesma URL: `https://rrjwanwjoupysmxoxuna.supabase.co/functions/v1/n8n-transaction-handler` (e `connect-telegram`).

### 7) Desconectar Telegram para reconectar em outra conta (item 5)
- `ProfileSettings.tsx`: nova seção "Conexão Telegram" mostrando o `telegram_chat_id` atual (mascarado, ex: `••••1234`) e botão "Desconectar". Confirmação `AlertDialog`. Ao confirmar: `UPDATE profiles SET telegram_chat_id = NULL`.
- Após desconectar, o usuário acessa o bot pela outra conta e usa o deep link normal (já existe em `TelegramAlert`).
- Edge case: o `telegram_chat_id` é único por chat do Telegram. Como cada conta de Lovable só pode ter 1 telegram_chat_id, e cada chat_id só pode estar em 1 profile (constraint não é unique no banco hoje, vou checar). Se 2 contas tentarem o mesmo chat_id, a última escrita ganha.

---

## Arquivos afetados

| # | Arquivo | Mudança |
|---|---|---|
| 1 | `src/contexts/AuthContext.tsx` | Adicionar `isAdmin` (role-based) |
| 2 | `src/pages/Settings.tsx` | Link discreto "Admin" no rodapé |
| 3 | `src/pages/Admin.tsx` | Tema claro (tokens semânticos), gating `isAdmin\|\|isSuperAdmin`, escopo restrito p/ admin comum, botões deletar |
| 4 | `src/components/settings/ProfileSettings.tsx` | Seção "Conexão Telegram" com botão desconectar |
| 5 | `src/lib/constants.ts` (novo) | `TELEGRAM_BOT_NAME` centralizado |
| 6 | `src/components/TelegramAlert.tsx` | Importar do constants.ts |
| 7 | `supabase/functions/admin-list-users/index.ts` | Validação por role (não email fixo); novas actions `delete_user`, `delete_household`; escopo limitado p/ admin comum |
| 8 | Migration | Policy `DELETE on households FOR super_admin`; opcional: unique constraint em `profiles.telegram_chat_id` |
| 9 | `mem://features/telegram-integration/changing-bot.md` (novo) | Checklist de troca de bot |
| 10 | `mem://core` (índice) | Adicionar regra "antes de mudar, mapear o que toca a funcionalidade e não quebrar nada existente" |
| 11 | `src/components/settings/HouseholdSettings.tsx` | (condicional, se usuário liberar Direct → trocar gate) |

---

## QA obrigatório

1. **Item 1**: login com `samucambui` → vai em Configurações, vê link "Admin" no rodapé → clica → entra em /admin com tema claro.
2. **Item 2 — super-admin**: `samucambui` e `mylla` acessam /admin, veem TODAS as famílias, podem impersonar/criar/deletar.
3. **Item 2 — admin comum**: criar role `admin` para um terceiro usuário → ele vê /admin com APENAS a própria família, sem botão "Entrar como" e sem deletar família.
4. **Item 2 — não-admin**: usuário `parent`/`member` tenta acessar `/admin` direto → redireciona para `/dashboard` (continua bloqueado).
5. **Deletar usuário**: super-admin clica lixeira → confirmação → conta apaga (auth + profile cascade).
6. **Deletar família**: super-admin clica lixeira → confirmação dupla → família + dados cascade.
7. **Item 3**: validar gates de plano (após resposta da dúvida) — Free, Essential, Direct, Private.
8. **Item 4**: ler memory `changing-bot.md` e verificar que constante `TELEGRAM_BOT_NAME` é usada em TODOS os lugares (grep).
9. **Item 5**: usuário com Telegram conectado vai em Perfil → Desconectar → confirma → `telegram_chat_id` vira NULL → barra amarela `TelegramAlert` reaparece → loga em outra conta → conecta normalmente.
10. **Não-regressão Fase 2/3**: estornos, pagamentos parciais, edição, exclusão, impersonation banner, badges Personal Banker, navegação de fatura com `?month` continuam funcionando.
11. **Mobile (375px)**: link Admin no rodapé não vaza, página Admin clara responde bem, botão Desconectar Telegram acessível.

---

## O que NÃO muda
- Lógica de cálculo de fatura, invoice_date, pagamentos, estornos, transferências
- RLS de tabelas existentes (exceto adicionar DELETE em households p/ super-admin)
- Hook `useEffectiveHousehold`, `ImpersonationContext`
- Edge functions `connect-telegram`, `n8n-transaction-handler`
- Schema do banco (exceto policy delete + opcional unique constraint)

## Riscos e mitigação
- **Risco**: deletar usuário/família é destrutivo. **Mitigação**: confirmação dupla com digitação do nome + cascade testado em ambiente local antes.
- **Risco**: admin comum ver dados de outra família. **Mitigação**: filtrar no edge function pelo `household_id` do caller via `get_user_household_id`.
- **Risco**: tema claro do /admin quebrar contraste em dark mode. **Mitigação**: usar tokens semânticos (`bg-background`, etc) que respeitam o tema ativo do usuário.

