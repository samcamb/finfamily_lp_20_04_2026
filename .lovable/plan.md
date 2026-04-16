
## Diagnóstico

O problema não parece estar no JSON. Seus dois formatos estão compatíveis com o importador atual.

O sinal mais forte é este:
- a função `import-statement` já foi alterada para usar `getUser`
- porém os logs mostram só `booted/shutdown`
- e **não aparece** o log inicial `import-statement called`

Isso indica que a requisição está falhando **antes de entrar no handler**, muito provavelmente na verificação automática de JWT do gateway.

Hoje está assim:
- `supabase/config.toml` → `[functions.import-statement] verify_jwt = true`
- `import-statement/index.ts` já valida o token manualmente com `Authorization` + `getUser`

Ou seja: há dupla validação, e a primeira está barrando a chamada antes do código rodar.

## Plano de correção mínima e segura

### 1) Corrigir só o fluxo da importação
Alterar apenas a função `import-statement`, sem mexer nas outras funções nem nas regras já existentes do sistema.

**Mudanças:**
- trocar `verify_jwt = true` para `verify_jwt = false` na função `import-statement`
- manter a validação manual dentro do próprio `index.ts`
- continuar exigindo `Authorization: Bearer ...`
- se não houver sessão válida, retornar erro amigável em JSON

Isso evita mexer no restante do sistema e elimina a falha “antes do handler”.

### 2) Garantir envio explícito do token no dialog
No `ImportStatementDialog.tsx`:
- usar também `session` do `useAuth()`
- ao chamar `supabase.functions.invoke('import-statement')`, enviar o header `Authorization: Bearer ${session.access_token}` explicitamente
- se não existir sessão, bloquear a análise e pedir novo login

Isso deixa o fluxo robusto sem alterar o funcionamento global do app.

### 3) Preservar exatamente o comportamento já em produção
Não vou alterar:
- lançamentos normais
- cartões / faturas / limite
- transferências existentes fora do importador
- regras de `invoice_date`
- RLS / banco / triggers
- `n8n-transaction-handler`

A correção fica isolada ao importador.

## Sobre o JSON do agente externo

Não precisa de mais campos obrigatórios para funcionar.

O suficiente continua sendo:
- `amount`
- `description`
- `categoryName`
- `type`
- `date`
- `installment_total`
- `is_paid`

Campos como:
- `action_intent`
- `action`
- `accountName`
- `toAccountName`

podem existir, mas **não são necessários** para esse importador.

### Recomendação pro agente
Para reduzir risco de erro, eu deixaria o agente sempre devolver só isso:

```json
[
  {
    "amount": 1662.05,
    "description": "Multas e IPVA",
    "categoryName": "Transporte",
    "type": "expense",
    "date": "2026-04-07",
    "installment_total": null,
    "is_paid": true
  }
]
```

### Regras importantes pro agente
- `amount` sempre número, nunca string
- `date` sempre `YYYY-MM-DD`
- `type` somente `income`, `expense` ou `transfer`
- `categoryName` exatamente com os nomes esperados
- `installment_total` inteiro ou `null`
- `is_paid` boolean

## Arquivos a ajustar

- `supabase/config.toml`
  - desligar `verify_jwt` só para `import-statement`
- `supabase/functions/import-statement/index.ts`
  - manter auth manual
  - devolver erro claro se token estiver ausente/expirado
  - manter o restante da lógica intacto
- `src/components/settings/ImportStatementDialog.tsx`
  - enviar token explicitamente
  - tratar sessão expirada antes do invoke

## Resultado esperado após a correção

Quando você colar esse mesmo JSON:
- a função vai finalmente entrar no handler
- a prévia deverá abrir normalmente
- transferências continuarão aparecendo como “Transfer → despesa” no preview
- a importação seguirá sem impactar o restante do sistema

## Observação de segurança e estabilidade

Vou tratar isso como **hotfix isolado**, com impacto mínimo:
- sem refatorar o sistema inteiro
- sem alterar comportamentos já funcionando
- mexendo apenas no caminho da importação em massa
