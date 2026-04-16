

## Investigação rápida
<lov-tool-use id="toolu_vrtx_013wHeDSE1kWgy5yRuNfG9Ff" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/settings/AccountsSettings.tsx\", \"lines\": \"1-50\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01YEVp47LoTutn5VH1FtUZxW" name="code--view" integration-id="code" data="{\"file_path\": \"supabase/functions/n8n-transaction-handler/index.ts\"}">
</lov-tool-use>
<lov-plan>

# Plano: Importação em Massa de Extratos / Faturas via IA

## Conceito

Em **Configurações → Contas / Cartões / Carteiras**, cada item ganha um menu **"Importar extrato"** que abre um diálogo onde o usuário cola texto, faz upload de PDF/imagem ou cola um JSON pronto (do agente que ele já criou). A IA do Lovable AI Gateway converte tudo num array de transações e pré-visualiza antes de salvar em massa.

## Arquitetura

```text
┌──────────────────────┐     ┌────────────────────────┐     ┌──────────────────────┐
│ ImportStatementDialog│ ──▶ │ Edge: import-statement │ ──▶ │ Lovable AI Gateway   │
│ (UI: cola/upload)    │     │ - parseia PDF/imagem   │     │ google/gemini-2.5-pro│
│                      │     │ - chama IA c/ prompt   │     │ (com tool_choice)    │
└──────────┬───────────┘     │ - retorna JSON         │     └──────────┬───────────┘
           │                  └────────────┬───────────┘                │
           │  ◀───────────── preview JSON ◀┘                            │
           │                                                            │
           ▼                                                            │
   Tabela de pré-visualização                                           │
   (editar categoria/data/valor por linha)                              │
           │                                                            │
           ▼                                                            │
   "Importar X transações" → INSERT bulk em `transactions`              │
   (vinculado à conta/cartão/carteira selecionada)                      │
```

## 1. Edge Function: `import-statement`

Nova função `supabase/functions/import-statement/index.ts`:

- Recebe `{ accountType, accountId, accountName, rawText?, fileBase64?, fileMime?, preParsedJson? }`.
- Valida JWT do usuário (pega `household_id` via SDK autenticado).
- Se `preParsedJson` for enviado → pula IA, usa direto (caso o usuário cole o output do agente próprio dele).
- Senão chama Lovable AI (`google/gemini-2.5-pro`) com:
  - O **mesmo system prompt** que o usuário forneceu (categorização estrita em 12 categorias, formato JSON, regras de `is_paid`, datas ISO, parcelamentos).
  - Para PDF/imagem: enviar como `image_url` (Gemini multimodal aceita base64 inline).
  - `tools` com schema obrigatório (array de transações) → garante JSON válido sem markdown.
- Retorna `{ transactions: [...], parsed_count }` para o cliente revisar.
- Tratar 429/402 do gateway → repassar ao cliente com mensagem amigável.

## 2. Componente: `ImportStatementDialog`

`src/components/settings/ImportStatementDialog.tsx`

**Props:** `{ open, onOpenChange, accountType: 'bank'|'card'|'wallet', accountId, accountName }`

**Etapa 1 — Entrada:**
- Tabs: **Texto** | **PDF/Imagem** | **JSON pronto**.
- "Texto" → `<Textarea>` para colar extrato bruto.
- "PDF/Imagem" → `<Input type=file accept=".pdf,image/*">`, lê via FileReader → base64.
- "JSON pronto" → `<Textarea>` para colar array vindo do agente externo.
- Botão **"Analisar"** chama edge function.

**Etapa 2 — Preview (tabela editável):**
- Lista todas as transações detectadas com colunas: data, descrição, categoria (Select editável reaproveitando categorias do household), valor, tipo, status (`is_paid`), parcelas.
- Checkbox por linha para incluir/excluir.
- Botão **"Importar N transações"** → bulk INSERT em `transactions` com `household_id`, `payment_method_id = accountId`, `payment_method_type = accountType`. Para cartão, `is_paid: false` (igual regra atual). Trigger SQL `set_invoice_date` cuida do `invoice_date` automaticamente.
- Toast com sucesso e fechamento.

## 3. Mapeamento de categorias

A IA devolve `categoryName` como string ("Alimentação", "Salário", etc.). No edge function (ou no momento do bulk insert) vamos:
- Buscar categoria existente no household por `lower(name)` + `type`.
- Se não existe, criar (fluxo igual ao do `n8n-transaction-handler` → `resolveCategory`). Assim o usuário não precisa pré-cadastrar as 12 categorias.

## 4. Integração com `AccountsSettings.tsx`

Em cada item de **Conta Bancária / Cartão / Carteira**, adicionar opção **"Importar extrato"** no `DropdownMenu` (ao lado de Editar/Excluir). Ao clicar abre `ImportStatementDialog` com o `accountId` e `accountType` certos.

## 5. Sobre o agente externo do usuário

O prompt do agente já está perfeito e devolve exatamente o array que precisamos. A aba **"JSON pronto"** permite colar diretamente esse output. **Recomendações pequenas pro agente:**
- Garantir que `accountName` venha sempre como string (nunca null) — já está implícito no fluxo PASSO 2.
- Manter `installment_total` como inteiro ou null (já está).
- Nada mais a mudar — o sistema vai aceitar o JSON dele e mapear categorias automaticamente.

## 6. config.toml

Adicionar bloco para a nova função:
```toml
[functions.import-statement]
verify_jwt = true
```

## Arquivos alterados

| Arquivo | Ação |
|---|---|
| `supabase/functions/import-statement/index.ts` | Nova edge function (parse + IA + retorno) |
| `supabase/config.toml` | Registrar a função com `verify_jwt = true` |
| `src/components/settings/ImportStatementDialog.tsx` | Novo componente (entrada + preview + insert) |
| `src/components/settings/AccountsSettings.tsx` | Item "Importar extrato" no dropdown de cada conta/cartão/carteira |

## O que NÃO muda
- Trigger `set_invoice_date` continua resolvendo `invoice_date` para cartão.
- `n8n-transaction-handler` permanece exatamente igual.
- RLS, lógica de saldos, fluxo de pagar fatura.

