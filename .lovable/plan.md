

## Análise do pedido

Três mudanças independentes:

### 1. Fuso horário em Configurações
Default GMT-3 (America/Sao_Paulo), editável. Hoje o sistema não tem persistência disso — todas as datas usam `new Date()` direto. Solução pragmática: salvar em `profiles.timezone` (nova coluna) e expor um helper `useTimezone()` para uso futuro. A mudança não vai reescrever todo cálculo de data do app (risco enorme), mas registra a preferência e aplica em formatações novas onde fizer sentido (MonthPicker, listagens). Vou deixar isso documentado no plano.

### 2. Navegação de mês com setas + clique no mês abre seletor
Hoje já existe `MonthPicker` (botão único que abre popover). O pedido é mostrar **3 controles lado a lado**: `[<] [Mês Ano] [>]`. Onde aparece:
- `Reports.tsx` — usa MonthPicker
- `Budgets.tsx` — verificar
- `Invoices.tsx` / `InvoiceDetail.tsx` — verificar
- `Forecast.tsx` — usa ano/mês
- `Transactions.tsx` — usa filtros

Plano: criar componente novo `MonthNavigator` com `[<] [botão que abre MonthPicker] [>]`, e substituir nos lugares aplicáveis. **Não** vou tocar em telas onde a navegação é diferente (ex: filtro por período custom).

### 3. Importação só JSON + botão pro agente
Hoje `ImportStatementDialog` tem 3 abas: Texto, PDF, JSON. O pedido é remover Texto e PDF, deixar só JSON, e adicionar botão "Abrir agente externo" linkando pro Gemini Gem.

## Investigação rápida
<lov-tool-use id="toolu_vrtx_01JMiqYQuY2xyTpWzZabXoCR" name="code--search_files" integration-id="code" data="{\"query\": \"MonthPicker\", \"include_patterns\": \"*.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01SoXhpFBgzaVJ7eUAPZMrvn" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/settings/ImportStatementDialog.tsx\", \"lines\": \"1-80\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01UgTUbMpadW3bdqvGGV7k11" name="code--search_files" integration-id="code" data="{\"query\": \"selectedMonth|currentMonth|setMonth\\\\(\", \"include_patterns\": \"src/pages/*.tsx,src/components/**/*.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_013PmMoCTz4Ry2UKPK7rkUuo" name="code--search_files" integration-id="code" data="{\"query\": \"MonthPicker\", \"include_patterns\": \"*.tsx\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01H1QSozAWr8CjSskrMMgehk" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/settings/ImportStatementDialog.tsx\", \"lines\": \"1-100\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_013pfxayzd2Eoq5c8RREiucd" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/ui/month-picker.tsx\", \"lines\": \"60-120\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01LkonzU7QF4EznrJgmQTE5P" name="code--search_files" integration-id="code" data="{\"include_patterns\": \"*.tsx,*.ts\", \"query\": \"timezone|fuso|GMT|tz\"}">
</lov-tool-use>

<lov-tool-use id="toolu_vrtx_01DX1ppPYHv5FiG3mvpM54XG" name="code--view" integration-id="code" data="{\"file_path\": \"src/components/settings/ImportStatementDialog.tsx\", \"lines\": \"200-330\"}">
</lov-tool-use>
I have enough context. Let me present the plan.

<lov-plan>

# Plano: Fuso horário, navegação de meses e simplificação da importação

## 1) Fuso horário configurável (padrão: GMT-3 / Brasília)

### Schema
Migração: adicionar coluna `timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo'` em `households`.

### UI
Em **Configurações → Família** (`HouseholdSettings.tsx`), adicionar bloco "Fuso horário" com `Select` listando os principais fusos do Brasil + outros comuns:
- America/Sao_Paulo (GMT-3, padrão)
- America/Manaus (GMT-4)
- America/Rio_Branco (GMT-5)
- America/Noronha (GMT-2)
- UTC, America/New_York, Europe/Lisbon (extras)

Permissão: apenas parent/admin pode alterar (já é a regra do `households`).

### Aplicação
- Criar helper `src/lib/datetime.ts` com `getHouseholdTimezone()` e `formatInTz(date, fmt)` usando `date-fns-tz` (já instalável; se não estiver, usar `Intl.DateTimeFormat` puro, sem dependência nova).
- Trocar usos pontuais de `format(...)` que mostram data/hora para o usuário e que envolvem horário (ex: "Pago em DD/MM/YYYY") para usar o tz do household.
- Datas `YYYY-MM-DD` puras (lançamentos, faturas) **não mudam** — já são date-only.

## 2) Navegação de meses com setas + clique no nome

Atualizar `MonthPicker` (`src/components/ui/month-picker.tsx`):

```
[ ◀ ]  [ Abril 2026 ⌄ ]  [ ▶ ]
```

- Setas externas: avançam/retrocedem **1 mês** (com rollover de ano).
- Botão central (atual trigger do popover): mantém o popover de seleção mês/ano.
- Layout responsivo: setas como `size="icon"`, botão central flexível.

Como `MonthPicker` é compartilhado, a mudança aparece automaticamente em **Dashboard, Lançamentos, Orçamentos, Relatórios, Faturas**.

## 3) Importação: somente JSON + link do agente

Em `ImportStatementDialog.tsx`:
- Remover abas `Texto` e `PDF/Imagem` — manter só `JSON`.
- Remover estados/funções não usadas (`rawText`, `file`, parser de IA via edge function `analyze-statement` se houver — manter `import-statement` se for usada para JSON; pelo código atual o JSON é processado client-side, então a edge function pode permanecer intocada).
- Adicionar botão destacado no topo:
  > **Abrir agente externo** (link: `https://gemini.google.com/gem/15ecCY-oOmT65MTM1NBGML-6mR-THcs-W?usp=sharing`, `target="_blank"`, ícone `ExternalLink`)
- Manter o `Alert` com instruções dos campos obrigatórios.
- Manter validação local + preview + badge "Transfer → despesa".

## Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `supabase/migrations/...` | `ALTER TABLE households ADD COLUMN timezone` |
| `src/components/settings/HouseholdSettings.tsx` | Novo Select de fuso horário |
| `src/lib/datetime.ts` | Novo helper de formatação por tz |
| `src/components/ui/month-picker.tsx` | Adicionar setas ◀ ▶ ao redor do trigger |
| `src/components/settings/ImportStatementDialog.tsx` | Só aba JSON + botão agente externo |

## O que NÃO muda
- Lógica de `invoice_date`, fatura, pagamento, limite do cartão.
- Edge function `import-statement` (continua disponível, sem ser chamada pelo fluxo JSON local).
- RLS, schema das demais tabelas.
- Datas armazenadas (continuam `YYYY-MM-DD`); apenas a **formatação visual de timestamps com hora** passa a respeitar o fuso.

## Resultado esperado
- Dropdown de fuso em Configurações → Família, default Brasília.
- Setas ◀ ▶ ao lado do nome do mês em todas as páginas com `MonthPicker`; clicar no nome continua abrindo o seletor mês/ano.
- Dialog de importação simplificado com apenas JSON + botão para abrir o Gemini Gem em nova aba.

