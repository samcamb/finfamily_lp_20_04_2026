

# Plano: Refatoração UX Inspirada no Organizze

## Resumo

Simplificação visual do FinFamily inspirada no Organizze: navegação limpa, dashboard focado em saldos/faturas/limites, tela de lançamentos com filtros avançados e formulário otimizado estilo Organizze, com ícones de "joia" para status pago/pendente.

---

## PASSO 1: Navegação (AppSidebar + MobileNav)

**Arquivos:** `src/components/layout/AppSidebar.tsx`, `src/components/layout/MobileNav.tsx`

Alterar `mainNavItems`:
- "Dashboard" → "Visão Geral" (LayoutDashboard, /dashboard)
- "Transações" → "Lançamentos" (Receipt, /transactions)
- Remover "Faturas" e "Projeção" do menu
- Manter: "Limites de Gastos" (novo item, /budgets — ou redireciona para dashboard com tab), "Metas" (/goals), "Configurações" (/settings)
- Adicionar "Relatórios" (BarChart3, /reports — redireciona para dashboard overview por enquanto)

MobileNav: mesma lógica — Home (Visão Geral), Lançamentos, Limites, Metas.

As rotas /forecast e /invoices continuam existindo no App.tsx (não quebrar links internos), apenas são removidas da navegação visível.

---

## PASSO 2: Dashboard "Visão Geral" (Dashboard.tsx + DashboardOverview.tsx)

**Arquivos:** `src/pages/Dashboard.tsx`, `src/components/dashboard/DashboardOverview.tsx`

Remover as abas (Tabs). O dashboard vira uma página única com 3 seções claras:

### Seção 1 — "Minhas Contas" (Card)
- Header: "Saldo Geral: R$ X.XXX" (soma bancos + carteiras)
- Lista cada banco com nome e saldo individual (clicável → navega para /transactions?account=ID)
- Lista cada carteira com nome e saldo

### Seção 2 — "Meus Cartões" (Card)
- Header: "Total Faturas: R$ X.XXX" (soma faturas do mês)
- Lista cada cartão com nome e valor da fatura do mês (clicável → abre página de fatura do cartão com visual similar a Organizze: saldo anterior, fatura atual, fechamento, vencimento, valor, botão pagar, lançamentos)

### Seção 3 — "Meus Limites" (BudgetOverview existente)
- Mantém as barras de progresso por categoria com gasto vs limite

Remover: MonthlyEvolutionChart, CategoryPieChart, DashboardWealth tab, DashboardByMember tab, DashboardBills tab, últimas transações. Esses componentes NÃO são deletados, apenas deixam de ser importados no Dashboard.

---

## PASSO 3: Página de Fatura Individual (Nova rota/componente)

**Novo arquivo:** `src/pages/InvoiceDetail.tsx`
**Nova rota:** `/invoices/:cardId` no App.tsx

Inspirado no Organizze (screenshots):
- Header: Logo cartão + nome + badge (FATURA ABERTA / FECHADA / PAGA)
- "Fatura [Mês Ano]"
- Box: Saldo mês anterior | Fatura atual | Fechamento
- Box: Vencimento | Valor da Fatura + botão PAGAR
- Seção "Lançamentos" com filtro e lista de transações do cartão naquele período
- Navegação < mês > para trocar período
- Reutiliza `useCreditCardInvoices` e `PayInvoiceDialog` existentes

---

## PASSO 4: Tela "Lançamentos" (Transactions.tsx + TransactionList + TransactionDialog + TransactionFilters)

### 4a. Página Transactions.tsx
- Renomear título para "Lançamentos"
- Adicionar MonthPicker no header (como o Organizze: < Abril 2026 >) para navegar entre meses — substituir o select de período
- Suportar query param `?account=ID` para filtrar por banco ao clicar no dashboard
- Manter cards de resumo (Receitas/Despesas/Saldo)

### 4b. TransactionFilters.tsx — Filtros avançados
- Substituir o select de período pelo MonthPicker no header
- Adicionar filtros: Banco/Cartão (select com payment methods), Categoria, Membro
- Adicionar campo de busca (Input com ícone Search) — filtra por descrição, valor
- Adicionar botões de ordenação: por data, por valor (asc/desc) — como controle de tabela

### 4c. TransactionList.tsx — Lista melhorada
- Manter colunas: Descrição, Categoria, Conta/Cartão, Data, Valor
- Adicionar coluna de Status com ícone "joia":
  - ThumbsDown cinza = Não pago (clicável)
  - ThumbsUp verde = Pago (clicável para reverter)
  - Ao clicar, faz update direto `is_paid` via supabase (como já faz DashboardBills)
- Mostrar ícone de RefreshCw para despesas fixas/recorrentes
- Mostrar badge "X/Y" para parcelas (já existe)
- Headers clicáveis para ordenar (data, valor, descrição)
- Mostrar saldo e previsto no rodapé (como Organizze: "saldo: X / previsto: Y")

### 4d. TransactionDialog.tsx — Formulário reorganizado
Ordem dos campos:
1. **Descrição** (obrigatório, já está no topo — manter)
2. **Valor (R$)** + **Data** (lado a lado)
3. **Conta/Cartão** (select unificado, com ícones) + **Categoria** (select com ícones, lado a lado)
4. **Repetir**: toggle entre "é uma despesa fixa" e "é um lançamento parcelado em"
   - Se fixa: select de frequência (Mensal, Trimestral, Semestral, Anual)
   - Se parcelado: input de quantidade + select de período (Semanas, Meses — padrão Meses)
5. **Status**: ícone ThumbsUp verde (pago) / ThumbsDown cinza (não pago) — toggle simples
6. **Link comprovante** (opcional, já existe)

Remover os quick date buttons (simplificar). Campos lado a lado em desktop, empilhados em mobile.

---

## PASSO 5: App.tsx — Ajustes de rotas

- Manter todas as rotas existentes (não quebrar nada)
- Adicionar rota `/invoices/:cardId` → `InvoiceDetail`
- `/forecast` e `/invoices` continuam funcionando, só saem do menu

---

## Arquivos alterados

| Arquivo | Ação |
|---------|------|
| `src/components/layout/AppSidebar.tsx` | Renomear itens, remover Faturas/Projeção |
| `src/components/layout/MobileNav.tsx` | Mesma lógica |
| `src/pages/Dashboard.tsx` | Remover tabs, simplificar para 3 seções |
| `src/components/dashboard/DashboardOverview.tsx` | Refatorar para Contas + Cartões + Limites |
| `src/pages/InvoiceDetail.tsx` | **Novo** — página de fatura individual estilo Organizze |
| `src/pages/Transactions.tsx` | Renomear, MonthPicker, suporte a filtro por account |
| `src/components/transactions/TransactionFilters.tsx` | Busca, filtro por banco/cartão, ordenação |
| `src/components/transactions/TransactionList.tsx` | Ícone joia pago/pendente clicável, ordenação |
| `src/components/transactions/TransactionDialog.tsx` | Reorganizar campos, opção fixa/parcelada |
| `src/App.tsx` | Adicionar rota `/invoices/:cardId` |

## O que NÃO muda

- Nenhuma tabela no banco
- Nenhuma edge function
- Nenhum hook de dados
- Componentes removidos da tela continuam no repositório (DashboardWealth, DashboardByMember, MonthlyEvolutionChart, etc.)

