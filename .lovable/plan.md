

Vou analisar a fatura anexada e o prompt do agente para entender o problema, depois propor as mudanças.
<lov-tool-use id="toolu_vrtx_014Dn538h6iJQJnjrH6bqgxw" name="document--parse_document" integration-id="document" data="{\"file_path\": \"user-uploads://Fatura_Itau_20260330-200906.pdf\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01GUBAA2GkwpvCFFvj32Jx71" name="document--parse_document" integration-id="document" data="{\"file_path\": \"user-uploads://Fatura_Itau_20260330-200906.pdf\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01CbQMca7JqBxJZQ5NrT7PZ9" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/settings/ImportStatementDialog.tsx\"}">
</lov-tool-use>
Já tenho o que preciso. A fatura confirma os pontos críticos: tem **lançamentos parcelados** (com texto tipo "01/12") cuja data da compra original pode ser antiga, mas a parcela pertence à fatura corrente, e a fatura tem cabeçalho com **vencimento** que define o mês da fatura.

<lov-plan>

# Plano: Treinar agente externo + sistema anti-duplicata + parcelamentos certos

## 1) Como treinar seu agente Gemini (somente prompt — você edita lá)

Ajustes no SYSTEM PROMPT do seu Gem para o app entender perfeitamente. Vou te entregar o prompt revisado pronto pra colar.

### O que muda na lógica do agente (3 regras novas)

**A) Cabeçalho da fatura — campo `invoice_due_date` no topo (opcional, mas recomendado)**
Quando o documento for fatura de cartão, antes do array, o agente deve identificar a data de vencimento da fatura (ex: `03/04/2026`) e usar para resolver datas de parcelas.

**B) Parcelamentos — gerar TODAS as parcelas futuras como itens separados**
Se um lançamento na fatura corrente diz `"COMPRA LOJA 03/12"`:
- Esse item da fatura é a **parcela 3**
- O agente cria 10 itens (parcelas 3 a 12), um por mês, com:
  - `amount` = valor da parcela (igual em todos)
  - `description` = `"COMPRA LOJA (03/12)"`, `"COMPRA LOJA (04/12)"`, ...
  - `date` = data de vencimento da fatura **da parcela correspondente** (mês N = vencimento da fatura + (N - parcela_atual) meses)
  - `installment_total` = 12
  - `installment_number` = N (campo novo)
  - `is_paid` = false
- **Não** cria as parcelas já pagas (1 e 2 do exemplo) — assumimos setup inicial onde o usuário só quer da fatura atual em diante.

**C) Data correta da parcela**
Para cartão, o `date` de cada parcela = vencimento da fatura em que ela cai. Isso evita o problema que você levantou (compra antiga jogando lançamento em fatura errada). O trigger SQL `set_invoice_date` recalcula `invoice_date` corretamente a partir disso.

### Prompt revisado (resumo do que vai mudar)
- Adiciona `installment_number` ao schema
- Para parcelados: gerar parcela atual + futuras (não passadas)
- Para cartão: `date` = vencimento da fatura daquela parcela, **não** a data original da compra
- Mantém todo o resto igual (categorias, types, is_paid, etc.)

Vou montar o prompt completo no fim da implementação para você colar no Gem.

## 2) Sistema anti-duplicata no importador (lado do app)

Antes de inserir cada transação, consultar `transactions` do household com:
- `amount` exato igual
- `date` igual
- `description` similar (normalização: lowercase, sem acento, sem múltiplos espaços; comparar por `LIKE` com primeiras palavras OU por igualdade após normalização)

### UI
- Na tela de revisão (após "Analisar"), cada linha duplicada ganha:
  - Badge amarelo `Já existe`
  - Checkbox **desmarcado por padrão**
  - Tooltip mostrando a transação existente (data, valor, descrição)
- Mensagem no topo: "X de Y já existem no sistema — desmarcadas automaticamente."
- Usuário ainda pode marcar manualmente se quiser duplicar mesmo assim.

### Implementação técnica
Em `ImportStatementDialog.handleAnalyze` (após receber `txs`):
1. Buscar `transactions` do household com `amount IN (...valores únicos)` e `date IN (...datas únicas)` — uma query só.
2. Marcar `selected = false` + `existsAlready = true` quando bater amount + date + descrição similar (Jaccard ou simples `includes` das 3 primeiras palavras).
3. Renderizar coluna nova "Status" com badge.

## 3) Suporte a `installment_number` no app

Hoje o importador já tem `installment_total` mas seta `installment_number: 1` fixo. Vamos passar a respeitar `installment_number` quando o JSON enviar (default 1 se ausente). Também aceitar `installment_group_id` opcional vindo do agente para amarrar parcelas — se não vier, gerar um UUID por descrição+amount+total no client.

## 4) Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `src/components/settings/ImportStatementDialog.tsx` | Anti-duplicata (query + UI), aceitar `installment_number` e `installment_group_id`, atualizar instruções no Alert |
| (sem mudança de schema, sem mudança de edge function) |  |

## 5) Entregável extra

No fim, te devolvo o **prompt completo revisado** (markdown pronto pra colar no Gemini Gem) com:
- Regra de parcelamento (gerar parcela atual + futuras com data = vencimento da fatura de cada parcela)
- Campo novo `installment_number`
- Reforço: pra cartão, `date` é o vencimento da fatura, não a data original da compra
- Tudo mais permanece igual ao seu prompt atual

## 6) O que NÃO muda
- Schema do banco
- Edge function `import-statement`
- Trigger `set_invoice_date` / `calculate_invoice_date`
- Fluxo de pagamento de fatura, limite, lançamentos manuais, etc.

## Resultado esperado

- Você cola o JSON gerado pelo Gem treinado.
- App detecta automaticamente itens já existentes (mesmo valor + data + descrição parecida) e desmarca.
- Parcelados da fatura atual viram N linhas (parcela atual + futuras), cada uma com data igual ao vencimento da fatura correspondente — caem na fatura certa via trigger.
- Você revisa, confirma e importa sem duplicar nada do histórico.

