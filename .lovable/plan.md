

# Plano: Melhorias em Categorias, Transações, Bancos e Orçamento Mensal

## Resumo

Seis melhorias no app: (1) seletor de ícones ao criar/editar categorias, (2) exibir ícones das categorias nas listagens, (3) descrição obrigatória e no topo do dialog de transação, (4) campo de data do saldo no cadastro de banco, (5) limite mensal por categoria com nova tabela, (6) resumo de orçamento no dashboard.

---

## 1. Seletor de ícones nas categorias

**Arquivo:** `src/components/settings/CategoriesSettings.tsx`

Adicionar um grid de ícones Lucide pré-definidos (ex: ShoppingCart, Utensils, Car, Home, Heart, Briefcase, Gamepad2, GraduationCap, Plane, Smartphone, Zap, Droplets, Stethoscope, Gift, Music, Dumbbell, Baby, Dog, Scissors, Bus) no dialog de criação/edição. O usuário clica no ícone desejado e ele é salvo no campo `icon` da categoria.

Na lista de categorias, renderizar o ícone Lucide dinâmico ao invés do genérico TrendingUp/TrendingDown.

**Novo componente:** `src/components/ui/icon-picker.tsx` — grid com ~20 ícones comuns, cada um clicável, com destaque no selecionado.

---

## 2. Ícones nas listagens de categorias e transações

**Arquivos:** `src/components/settings/CategoriesSettings.tsx`, `src/components/transactions/TransactionList.tsx`, `src/components/transactions/TransactionDialog.tsx`

Criar helper `renderCategoryIcon(iconName)` que mapeia o nome do ícone para o componente Lucide. Usar na lista de categorias, na lista de transações e no select de categorias do dialog de transação.

---

## 3. Descrição obrigatória e no topo

**Arquivo:** `src/components/transactions/TransactionDialog.tsx`

- Mover o campo `description` para ser o primeiro campo do formulário (antes de `amount`)
- Alterar o schema: `description: z.string().min(1, 'Descrição é obrigatória').max(255)`
- Mudar o label de "Descrição (opcional)" para "Descrição *"
- Trocar `Textarea` por `Input` simples para agilizar

**Cuidado:** Não alterar nada na edge function `n8n-transaction-handler` — a descrição continua opcional no backend/n8n.

---

## 4. Campo de data do saldo no banco

**Arquivo:** `src/components/settings/BankAccountDialog.tsx`

Adicionar campo "Data do saldo" (input date) ao formulário. Isso é apenas informativo para o usuário saber de quando é aquele saldo.

**Migração:** Adicionar coluna `balance_date` (date, nullable) na tabela `bank_accounts`.

O saldo (`balance`) já existe e já é usado nos cálculos do dashboard — não precisa mudar nada nos relatórios.

---

## 5. Limite mensal por categoria (orçamento)

**Migração:** Nova tabela `category_budgets`:
```sql
CREATE TABLE public.category_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  household_id uuid NOT NULL,
  monthly_limit numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE public.category_budgets ENABLE ROW LEVEL SECURITY;
-- RLS: mesmo padrão do household
```

**Arquivo:** `src/components/settings/CategoriesSettings.tsx` — adicionar campo "Limite mensal (R$)" no dialog de criação/edição de categoria.

**Novo hook:** `src/hooks/useCategoryBudgets.ts` — CRUD para `category_budgets`.

---

## 6. Resumo de orçamento no Dashboard

**Arquivo:** `src/components/dashboard/DashboardOverview.tsx`

Adicionar seção "Orçamento do Mês" abaixo dos KPIs. Para cada categoria com limite definido, mostrar:
- Nome + ícone da categoria
- Barra de progresso (gasto / limite)
- Valores: "R$ gasto / R$ limite"
- Cor: verde (<80%), amarelo (80-100%), vermelho (>100%)

**Arquivo:** `src/pages/Dashboard.tsx` — passar `categoryBudgets` para o componente.

---

## Arquivos alterados

| Arquivo | Ação |
|---------|------|
| `src/components/ui/icon-picker.tsx` | Novo componente |
| `src/components/settings/CategoriesSettings.tsx` | Seletor de ícones + campo limite |
| `src/components/transactions/TransactionDialog.tsx` | Descrição obrigatória e no topo |
| `src/components/transactions/TransactionList.tsx` | Ícones das categorias |
| `src/components/settings/BankAccountDialog.tsx` | Campo data do saldo |
| `src/hooks/useCategoryBudgets.ts` | Novo hook |
| `src/components/dashboard/DashboardOverview.tsx` | Seção orçamento |
| `src/pages/Dashboard.tsx` | Passar budgets |
| Migração SQL | `balance_date` + tabela `category_budgets` |

## Segurança

- Edge functions (n8n, admin, telegram) **não serão alteradas**
- RLS nas novas tabelas segue o padrão existente (household_id)
- Descrição continua opcional no backend — só obrigatória no formulário UI

