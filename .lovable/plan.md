

# Plano: Reestruturar Categorias com Hierarquia (Subcategorias) e Novo Cálculo de Limites

## Conceito

O salário é dividido em 4 grupos de despesa:
- **40% Fixas** (categoria direta)
- **30% Variáveis** (grupo virtual, subdivido em subcategorias)
- **20% Investimentos** (categoria direta)
- **10% Wish List** (categoria direta)

"Variáveis" não é uma categoria — é um agrupamento. As subcategorias de Variáveis têm percentuais sobre os 30%:
- 40% Lazer = 12% do salário
- 30% Alimentação = 9% do salário
- 20% Emergências = 6% do salário
- 10% Transporte = 3% do salário

Receitas padrão: Salário, Empréstimos, Investimentos, Outras receitas.

Categoria "Outras despesas" como fallback.

## Alterações no Banco de Dados

### Migration 1: Adicionar `parent_category_id` e `budget_group` à tabela `categories`

```sql
ALTER TABLE public.categories ADD COLUMN parent_category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL;
ALTER TABLE public.categories ADD COLUMN budget_group text; -- 'fixas','variaveis','investimentos','wishlist'
```

O campo `budget_group` identifica a qual grupo do salário a categoria pertence. Categorias com `parent_category_id` são subcategorias (ex: Lazer é filha do grupo "Variáveis"). O `budget_percentage` no `category_budgets` passa a representar % dentro do grupo (não do salário total).

### Migration 2: Atualizar dados existentes em TODOS os households

Script SQL que para cada household:
1. Remove categorias de despesa antigas que não seguem o padrão
2. Garante que existam: Fixas (group=fixas), Lazer/Alimentação/Emergências/Transporte (group=variaveis), Investimentos (group=investimentos), Wish List (group=wishlist), Outras despesas
3. Garante receitas: Salário, Empréstimos, Investimentos, Outras receitas
4. Atualiza `budget_percentage` nos `category_budgets` com os valores corretos
5. Define `budget_group` em cada categoria

## Alterações no Código

### 1. `src/hooks/useCategories.ts`
- Adicionar `parent_category_id` e `budget_group` ao tipo `Category`
- Expor `subcategories(parentId)` helper

### 2. `src/pages/NewAccount.tsx`
- Atualizar `DEFAULT_CATEGORIES` com a nova estrutura:
  - Fixas (budget_group='fixas', percentage=40 do salário)
  - Lazer (budget_group='variaveis', percentage=40 dos 30%)
  - Alimentação (budget_group='variaveis', percentage=30 dos 30%)
  - Emergências (budget_group='variaveis', percentage=20 dos 30%)
  - Transporte (budget_group='variaveis', percentage=10 dos 30%)
  - Investimentos (budget_group='investimentos', percentage=20 do salário)
  - Wish List (budget_group='wishlist', percentage=10 do salário)
  - Outras despesas (sem grupo)
  - Receitas: Salário, Empréstimos, Investimentos, Outras receitas

### 3. `src/components/settings/CategoriesSettings.tsx` (reescrita principal)
- **Salário + botão único "Calcular Limites"** (remove botão "Salvar" separado)
- Ao calcular:
  - Salva salário
  - Fixas = salário × 40%
  - Variáveis total = salário × 30%
  - Lazer = variáveis × 40%, Alimentação = variáveis × 30%, etc.
  - Investimentos = salário × 20%
  - Wish List = salário × 10%
  - Salva tudo automaticamente no banco
- **Visualização hierárquica das despesas**:
  - Mostrar grupos (Fixas 40%, Variáveis 30%, Investimentos 20%, Wish List 10%) com total = 100%
  - Dentro de Variáveis, mostrar subcategorias indentadas com seus %
  - Cada item editável (% e/ou valor)
- Manter botões de adicionar/remover categorias e subcategorias
- Dialog de edição permite escolher se é subcategoria (de qual grupo)

### 4. `src/components/dashboard/BudgetOverview.tsx`
- Ajustar para mostrar hierarquia: grupos com subcategorias agrupadas

### 5. `src/components/transactions/TransactionDialog.tsx`
- No select de categoria, agrupar subcategorias sob o nome do grupo (OptGroup visual)

### 6. `src/hooks/useCategoryBudgets.ts`
- O `budget_percentage` agora pode significar % do salário (categorias diretas) ou % do grupo (subcategorias)
- Adicionar campo `percentage_base` ao contexto: 'salary' ou 'group'

## Arquivos Alterados

| Arquivo | Ação |
|---------|------|
| Migration SQL | Adicionar `parent_category_id`, `budget_group` + atualizar dados existentes |
| `src/hooks/useCategories.ts` | Novo tipo com campos hierárquicos |
| `src/pages/NewAccount.tsx` | Novos defaults com hierarquia |
| `src/components/settings/CategoriesSettings.tsx` | Reescrever UI hierárquica + cálculo |
| `src/components/dashboard/BudgetOverview.tsx` | Visualização agrupada |
| `src/components/transactions/TransactionDialog.tsx` | Select agrupado |
| `src/hooks/useCategoryBudgets.ts` | Lógica de cálculo hierárquico |

## O que NÃO muda

- Tabela `transactions`, `recurring_transactions` — continuam referenciando `category_id` normalmente
- Fluxo de faturas, transferências, dashboard de saldos
- Nenhuma edge function
- Todas as demais funcionalidades do sistema

