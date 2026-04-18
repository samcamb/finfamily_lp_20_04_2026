

# Plano: 3 correções

## 1) Telegram: dividir valor pelo número de parcelas

**Problema:** áudio "comprei 1000 dividido em 10x" → agente envia `amount: 1000, installment_total: 10` → handler cria 10 transações de R$ 1.000 (total R$ 10.000).

**Causa:** em `n8n-transaction-handler/index.ts` linha 342, no loop de parcelamento usa `Math.abs(Number(amount))` em cada parcela sem dividir.

**Correção (server-side, à prova de prompt):**
- No bloco `--- MODO PARCELAMENTO ---` (linhas 331-374), detectar se `amount` parece ser o total (heurística: sempre dividir por `parsedInstallments` quando vier do Telegram).
- Para evitar quebrar a importação em massa (que já manda valor por parcela), criar um campo opcional `amount_is_total` no payload do Telegram (default `true` quando vem do n8n). O importador continua mandando valor já dividido.
- Mais simples e robusto: **assumir que valor do Telegram é sempre o total da compra**. Calcular `parcelaValor = amount / parsedInstallments` (arredondado a 2 casas) e ajustar a última parcela com a diferença pra não perder centavos.
- Pequeno ajuste no prompt do agente IA (n8n) para reforçar: "amount = valor TOTAL da compra, não da parcela".

## 2) Importação em massa: aceitar devoluções/estornos

**Problema:** fatura tem linhas negativas (ex: `Shein.com -219,91` = estorno). Validação atual em `ImportStatementDialog.tsx` linha 137-138 rejeita `amount <= 0`.

**Correção:**
- **No prompt do agente Gemini de fatura (que você cola no Gem):** instruir explicitamente:
  - Linha negativa na fatura = estorno/devolução → gerar como `type: "income"` e `amount` positivo
  - `categoryName` da devolução = mesma categoria do gasto original (ex: estorno de roupa = "Wish List" ou "Vestuário")
  - `description` deve começar com "Estorno - " para deixar claro
- **No app (`ImportStatementDialog.tsx`):** sem mudança técnica necessária se o agente seguir a regra. Como reforço, posso aceitar `amount` negativo no JSON e converter automaticamente para `type=income` + `amount` positivo (defesa em profundidade).

## 3) Editar categoria de uma parcela → propagar para todas

**Hoje:** `installment_group_id` já existe no schema e é preenchido em todas as parcelas. Falta a UI.

**Correção em `TransactionDialog.tsx` (edição):**
- Detectar se a transação editada tem `installment_group_id != null`
- Quando o usuário muda **categoria** (e só ela), mostrar checkbox: **"Aplicar a todas as 10 parcelas desta compra"** (marcado por padrão)
- No submit, se marcado: rodar `update transactions set category_id = X where installment_group_id = Y` (via `useTransactions`)
- Funciona pra qualquer campo "compartilhado" da compra: começar só com **categoria** (foco do pedido) e deixar arquitetura pronta pra estender depois (descrição, etc.)

Pequeno ajuste extra: o hook `updateTransaction` em `useTransactions.ts` já aceita update genérico — vou só adicionar uma função `updateInstallmentGroup({ groupId, patch })`.

## Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `supabase/functions/n8n-transaction-handler/index.ts` | Dividir `amount / installment_total` no loop de parcelamento (item 1) |
| `src/components/settings/ImportStatementDialog.tsx` | Aceitar `amount` negativo no JSON → converter para income (item 2 reforço) |
| `src/components/transactions/TransactionDialog.tsx` | Checkbox "aplicar a todas as parcelas" quando há `installment_group_id` (item 3) |
| `src/hooks/useTransactions.ts` | Nova mutation `updateInstallmentGroup` (item 3) |

## Entregáveis extras (texto)

- **Snippet revisado** para colar no prompt do agente Gemini de fatura (regras de devolução/estorno)
- **Snippet revisado** para colar no prompt do agente IA do n8n (reforço: amount = total da compra, não da parcela)

## O que NÃO muda
- Schema do banco (`installment_group_id` já existe)
- Fluxo do importador (continua mandando valor por parcela como hoje)
- Lógica de `invoice_date` / triggers
- Demais ações do n8n handler (`mark_paid`, transferências, recorrências)

## Resultado esperado
1. Áudio "1000 em 10x" → 10 parcelas de R$ 100 cadastradas corretamente
2. Fatura com Shein -219,91 → entra como receita "Estorno Shein" e abate o total
3. Editar categoria de "Curso XPTO (03/12)" → checkbox propaga pras 12 parcelas com 1 clique

