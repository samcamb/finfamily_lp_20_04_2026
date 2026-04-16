

# Plano: Corrigir erro de importação JSON + endurecer validação

## Causa do erro (investigada)

1. **Auth falhando silenciosamente na edge function.** A função usa `supabase.auth.getClaims(token)` (API instável via esm.sh sem versão fixa) + `verify_jwt = true` no config. Logs mostram `shutdown`/`booted` mas **nenhum log do request** → o gateway está rejeitando ou a validação interna explode antes de logar. Resultado no cliente: "Edge Function returned a non-2xx status code".

2. **Não é problema do JSON do agente.** O JSON está bem formado e bate com o schema do `normalizeExternalJson`.

## Correções

### 1. Edge function `import-statement` — simplificar auth
- Trocar `getClaims` por `supabase.auth.getUser(token)` (API estável e suficiente).
- Manter `verify_jwt = true` no config (Supabase já valida JWT antes do handler) **ou** mudar para `false` e validar manualmente — vou padronizar com `verify_jwt = true` + `getUser` como fallback.
- Adicionar **logs detalhados** no início (`console.log("import-statement called", { hasAuth, bodyKeys })`) pra próximas depurações.
- Pinar versão do supabase-js: `https://esm.sh/@supabase/supabase-js@2.45.0`.
- Retornar erros em formato `{ error: string }` com status 200 quando vier de validação (evita o "non-2xx" genérico no cliente que esconde a mensagem real).

### 2. `ImportStatementDialog.tsx` — validação + tratamento de transfer
- Antes de chamar a função, validar localmente cada item do JSON: campos obrigatórios (`amount`, `description`, `date`, `type`), tipos válidos. Mostrar erro amigável listando linhas problemáticas.
- **Transferências (`type: "transfer"`)**: hoje viram um `expense` com `is_transfer=true` no insert, mas não criam o débito + crédito espelhado nem o registro em `transfers`. Solução pragmática para essa importação em massa: **converter `transfer` para `expense`** com aviso visual (badge "Transfer → tratada como despesa") e deixar o usuário desmarcar se quiser. Adicionar um helper na UI explicando: "Transferências precisam ser registradas pela tela Transferências; aqui foram convertidas em saídas pra refletir o débito da conta".
- Mostrar mensagem de erro do edge function (`data.error`) com mais clareza no toast.

### 3. Recomendações para o agente externo (resposta direta ao usuário)
O JSON dele já está ótimo. Pequenos ajustes que evitam erros:

| Campo | Recomendação |
|---|---|
| `amount` | Sempre número positivo (já faz) — mas garantir que **nunca venha string** (`"200.00"` quebraria). |
| `date` | Sempre `YYYY-MM-DD` válido. Nunca `null` nem `""`. |
| `type` | Limitar a `"income" \| "expense" \| "transfer"`. Padrão `expense` se incerto. |
| `categoryName` | **Apenas as 12 categorias** do prompt. Se a IA inventar ("Outros" em vez de "Outras despesas"), o sistema cria categoria nova — feio. Reforçar no prompt: "Use SOMENTE os nomes exatos da lista". |
| `is_paid` | `true` para extrato bancário, `false` só para fatura de cartão em aberto. |
| `installment_total` | `null` ou inteiro. Nunca string. |
| `accountName` | Pode vir vazio — o sistema usa o cartão/conta selecionado na UI, então **na importação via dialog esse campo é ignorado**. Pode até remover. |
| `toAccountName` | Não usado pelo importador (transfer vira expense). Pode remover. |
| `action_intent` / `action` | Ignorados pelo importador. Pode remover pra reduzir payload. |

**Resumo curto pro prompt do agente**: "Retorne SOMENTE os campos `amount` (number), `description` (string), `categoryName` (string da lista), `type` ('income'|'expense'|'transfer'), `date` ('YYYY-MM-DD'), `installment_total` (int|null), `is_paid` (boolean). Use exatamente os nomes das 12 categorias listadas."

## Arquivos alterados

| Arquivo | Ação |
|---|---|
| `supabase/functions/import-statement/index.ts` | Trocar `getClaims`→`getUser`, pinar versão SDK, logs detalhados, retornar `error` com 200 em validações |
| `src/components/settings/ImportStatementDialog.tsx` | Validação local pré-envio, conversão visível de `transfer`→`expense`, exibir mensagem de erro real |

## O que NÃO muda
- Schema de `transactions`, RLS, triggers de `invoice_date`.
- Lógica de cartão (`is_paid=false` para limite).
- Fluxo da aba Texto/PDF (continua chamando IA).

