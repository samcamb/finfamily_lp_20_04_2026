import { useState, useEffect } from 'react';
import { useCategories, Category } from '@/hooks/useCategories';
import { useCategoryBudgets } from '@/hooks/useCategoryBudgets';
import { useHousehold } from '@/hooks/useHousehold';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, TrendingUp, TrendingDown, Calculator, DollarSign } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { IconPicker, renderCategoryIcon } from '@/components/ui/icon-picker';

type CategoryType = 'income' | 'expense';

interface CategoryFormData {
  name: string;
  type: CategoryType;
  icon: string;
  monthlyLimit: string;
  budgetPercentage: string;
  budgetGroup: string;
}

// Salary distribution groups
const SALARY_GROUPS = [
  { key: 'fixas', label: 'Fixas', percentage: 40 },
  { key: 'variaveis', label: 'Variáveis', percentage: 30 },
  { key: 'investimentos', label: 'Investimentos', percentage: 20 },
  { key: 'wishlist', label: 'Wish List', percentage: 10 },
];

export function CategoriesSettings() {
  const { profile } = useAuth();
  const { categories, isLoading, deleteCategory } = useCategories();
  const { budgets, upsertBudget, getBudgetForCategory } = useCategoryBudgets();
  const { household, updateSalary } = useHousehold();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [salaryInput, setSalaryInput] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);
  const [formData, setFormData] = useState<CategoryFormData>({
    name: '',
    type: 'expense',
    icon: 'tag',
    monthlyLimit: '',
    budgetPercentage: '',
    budgetGroup: '',
  });

  useEffect(() => {
    if (household?.monthly_salary) {
      setSalaryInput(String(household.monthly_salary));
    }
  }, [household?.monthly_salary]);

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['categories'] });
    queryClient.invalidateQueries({ queryKey: ['category_budgets'] });
  };

  const resetForm = () => {
    setFormData({ name: '', type: 'expense', icon: 'tag', monthlyLimit: '', budgetPercentage: '', budgetGroup: '' });
    setEditingCategory(null);
  };

  const handleOpenDialog = (category?: Category) => {
    if (category) {
      setEditingCategory(category.id);
      const budget = getBudgetForCategory(category.id);
      setFormData({
        name: category.name,
        type: category.type,
        icon: category.icon || 'tag',
        monthlyLimit: budget ? String(budget.monthly_limit) : '',
        budgetPercentage: budget?.budget_percentage ? String(budget.budget_percentage) : '',
        budgetGroup: category.budget_group || '',
      });
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!profile?.household_id || !formData.name.trim()) return;

    setIsSaving(true);
    try {
      let categoryId = editingCategory;
      const catPayload: any = {
        name: formData.name.trim(),
        type: formData.type,
        icon: formData.icon,
      };
      if (formData.type === 'expense' && formData.budgetGroup) {
        catPayload.budget_group = formData.budgetGroup;
      } else if (formData.type === 'income') {
        catPayload.budget_group = null;
      }

      if (editingCategory) {
        const { error } = await supabase
          .from('categories')
          .update(catPayload)
          .eq('id', editingCategory);
        if (error) throw error;
        toast({ title: 'Categoria atualizada' });
      } else {
        const { data, error } = await supabase
          .from('categories')
          .insert({ ...catPayload, household_id: profile.household_id })
          .select('id')
          .single();
        if (error) throw error;
        categoryId = data.id;
        toast({ title: 'Categoria criada' });
      }

      if (categoryId && formData.type === 'expense') {
        const limit = parseFloat(formData.monthlyLimit) || 0;
        const pct = parseFloat(formData.budgetPercentage) || 0;
        await upsertBudget.mutateAsync({ category_id: categoryId, monthly_limit: limit, budget_percentage: pct });
      }

      invalidateAll();
      setIsDialogOpen(false);
      resetForm();
    } catch (error: any) {
      toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCategory.mutateAsync(id);
      toast({ title: 'Categoria excluída' });
    } catch (error: any) {
      toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
    }
  };

  const handleCalculateLimits = async () => {
    const salary = parseFloat(salaryInput) || 0;
    if (salary <= 0) {
      toast({ title: 'Informe o salário', description: 'Digite um valor de salário antes de calcular.', variant: 'destructive' });
      return;
    }

    setIsCalculating(true);
    try {
      await updateSalary.mutateAsync(salary);

      for (const cat of expenseCategories) {
        const budget = getBudgetForCategory(cat.id);
        const pct = budget?.budget_percentage || 0;
        if (pct <= 0) continue;

        let limit = 0;
        if (cat.budget_group === 'variaveis') {
          // Subcategory: pct is % of the 30% group
          const groupTotal = salary * 0.30;
          limit = Math.round((groupTotal * pct) / 100);
        } else if (cat.budget_group === 'fixas') {
          limit = Math.round((salary * pct) / 100);
        } else if (cat.budget_group === 'investimentos') {
          limit = Math.round((salary * pct) / 100);
        } else if (cat.budget_group === 'wishlist') {
          limit = Math.round((salary * pct) / 100);
        } else {
          limit = Math.round((salary * pct) / 100);
        }

        await upsertBudget.mutateAsync({ category_id: cat.id, monthly_limit: limit, budget_percentage: pct });
      }

      invalidateAll();
      toast({ title: 'Limites calculados!', description: `Limites atualizados com base no salário de R$ ${salary.toLocaleString('pt-BR')}` });
    } catch (error: any) {
      toast({ title: 'Erro ao calcular', description: error.message, variant: 'destructive' });
    } finally {
      setIsCalculating(false);
    }
  };

  const salary = parseFloat(salaryInput) || 0;

  // Group expense categories by budget_group
  const getCategoriesForGroup = (group: string) => expenseCategories.filter(c => c.budget_group === group);
  const ungroupedExpenses = expenseCategories.filter(c => !c.budget_group);

  const getGroupTotal = (group: string) => {
    const groupPct = SALARY_GROUPS.find(g => g.key === group)?.percentage || 0;
    return salary > 0 ? Math.round((salary * groupPct) / 100) : 0;
  };

  const getCatLimit = (cat: Category) => {
    const budget = getBudgetForCategory(cat.id);
    return budget?.monthly_limit || 0;
  };

  const getCatPct = (cat: Category) => {
    const budget = getBudgetForCategory(cat.id);
    return budget?.budget_percentage || 0;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Salary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-success" />
            Salário Mensal Planejado
          </CardTitle>
          <CardDescription>
            Informe seu salário e clique em "Calcular Limites" para distribuir automaticamente entre as categorias.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Label htmlFor="salary-input" className="sr-only">Salário</Label>
              <Input
                id="salary-input"
                type="number"
                min="0"
                step="0.01"
                placeholder="Ex: 10000.00"
                value={salaryInput}
                onChange={(e) => setSalaryInput(e.target.value)}
              />
            </div>
            <Button onClick={handleCalculateLimits} disabled={isCalculating}>
              {isCalculating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Calculator className="mr-2 h-4 w-4" />}
              Calcular Limites
            </Button>
          </div>
          {salary > 0 && (
            <div className="mt-4 p-3 rounded-lg bg-muted/50 text-sm space-y-1">
              <p className="font-medium">Distribuição do salário (R$ {salary.toLocaleString('pt-BR')}):</p>
              {SALARY_GROUPS.map(g => (
                <div key={g.key} className="flex justify-between text-muted-foreground">
                  <span>{g.percentage}% {g.label}</span>
                  <span>R$ {getGroupTotal(g.key).toLocaleString('pt-BR')}</span>
                </div>
              ))}
              <div className="flex justify-between font-semibold border-t pt-1 mt-1">
                <span>100% Total</span>
                <span>R$ {salary.toLocaleString('pt-BR')}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Categories Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Categorias</h3>
          <p className="text-sm text-muted-foreground">Gerencie as categorias de receitas e despesas</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="h-4 w-4 mr-2" />
              Nova Categoria
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingCategory ? 'Editar Categoria' : 'Nova Categoria'}</DialogTitle>
              <DialogDescription>
                {editingCategory ? 'Altere as informações da categoria' : 'Crie uma nova categoria para suas transações'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="category-name">Nome</Label>
                <Input
                  id="category-name"
                  placeholder="Ex: Alimentação"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={formData.type} onValueChange={(v: CategoryType) => setFormData(prev => ({ ...prev, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="expense">
                      <div className="flex items-center gap-2">
                        <TrendingDown className="h-4 w-4 text-destructive" />
                        Despesa
                      </div>
                    </SelectItem>
                    <SelectItem value="income">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-success" />
                        Receita
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Ícone</Label>
                <IconPicker value={formData.icon} onChange={(icon) => setFormData(prev => ({ ...prev, icon }))} />
              </div>
              {formData.type === 'expense' && (
                <>
                  <div className="space-y-2">
                    <Label>Grupo de orçamento</Label>
                    <Select value={formData.budgetGroup} onValueChange={(v) => setFormData(prev => ({ ...prev, budgetGroup: v }))}>
                      <SelectTrigger><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fixas">Fixas (40% do salário)</SelectItem>
                        <SelectItem value="variaveis">Variáveis (subcategoria dos 30%)</SelectItem>
                        <SelectItem value="investimentos">Investimentos (20% do salário)</SelectItem>
                        <SelectItem value="wishlist">Wish List (10% do salário)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="budget-pct">Percentual (%)</Label>
                      <Input
                        id="budget-pct"
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        placeholder="Ex: 30"
                        value={formData.budgetPercentage}
                        onChange={(e) => {
                          const pct = e.target.value;
                          setFormData(prev => ({ ...prev, budgetPercentage: pct }));
                          if (salary > 0 && pct) {
                            const pctNum = parseFloat(pct);
                            let limit = 0;
                            if (formData.budgetGroup === 'variaveis') {
                              limit = Math.round(((salary * 0.30) * pctNum) / 100);
                            } else {
                              limit = Math.round((salary * pctNum) / 100);
                            }
                            setFormData(prev => ({ ...prev, budgetPercentage: pct, monthlyLimit: String(limit) }));
                          }
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="monthly-limit">Limite mensal (R$)</Label>
                      <Input
                        id="monthly-limit"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={formData.monthlyLimit}
                        onChange={(e) => setFormData(prev => ({ ...prev, monthlyLimit: e.target.value }))}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formData.budgetGroup === 'variaveis'
                      ? 'O percentual é sobre os 30% de Variáveis do salário.'
                      : 'O percentual é sobre o salário total.'}
                  </p>
                </>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave} disabled={isSaving || !formData.name.trim()}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingCategory ? 'Salvar' : 'Criar'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Income */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-success">
              <TrendingUp className="h-5 w-5" />
              Receitas
            </CardTitle>
            <CardDescription>{incomeCategories.length} {incomeCategories.length === 1 ? 'categoria' : 'categorias'}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {incomeCategories.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma categoria de receita</p>
              ) : (
                incomeCategories.map((cat) => (
                  <div key={cat.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-success/10 text-success">
                        {renderCategoryIcon(cat.icon)}
                      </div>
                      <span className="font-medium">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(cat)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(cat.id)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Expenses - Hierarchical */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <TrendingDown className="h-5 w-5" />
              Despesas
            </CardTitle>
            <CardDescription>{expenseCategories.length} {expenseCategories.length === 1 ? 'categoria' : 'categorias'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {SALARY_GROUPS.map(group => {
              const groupCats = getCategoriesForGroup(group.key);
              if (groupCats.length === 0 && group.key !== 'variaveis') return null;
              const groupTotal = getGroupTotal(group.key);
              const isVariaveis = group.key === 'variaveis';

              return (
                <div key={group.key} className="space-y-1">
                  <div className="flex items-center justify-between px-2 py-1.5 rounded bg-muted/80">
                    <span className="text-sm font-semibold">{group.percentage}% {group.label}</span>
                    {salary > 0 && <span className="text-xs font-medium text-muted-foreground">R$ {groupTotal.toLocaleString('pt-BR')}</span>}
                  </div>
                  {isVariaveis ? (
                    <div className="ml-4 space-y-1">
                      {groupCats.map(cat => {
                        const pct = getCatPct(cat);
                        const limit = getCatLimit(cat);
                        return (
                          <div key={cat.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                            <div className="flex items-center gap-2">
                              <div className="h-7 w-7 rounded flex items-center justify-center bg-destructive/10 text-destructive">
                                {renderCategoryIcon(cat.icon, 'h-3.5 w-3.5')}
                              </div>
                              <div>
                                <span className="text-sm font-medium">{cat.name}</span>
                                <p className="text-xs text-muted-foreground">
                                  {pct > 0 && <span>{pct}% das variáveis</span>}
                                  {pct > 0 && limit > 0 && ' · '}
                                  {limit > 0 && <span>R$ {limit.toLocaleString('pt-BR')}</span>}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenDialog(cat)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(cat.id)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    groupCats.map(cat => {
                      const pct = getCatPct(cat);
                      const limit = getCatLimit(cat);
                      return (
                        <div key={cat.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 ml-2">
                          <div className="flex items-center gap-2">
                            <div className="h-7 w-7 rounded flex items-center justify-center bg-destructive/10 text-destructive">
                              {renderCategoryIcon(cat.icon, 'h-3.5 w-3.5')}
                            </div>
                            <div>
                              <span className="text-sm font-medium">{cat.name}</span>
                              {(pct > 0 || limit > 0) && (
                                <p className="text-xs text-muted-foreground">
                                  {pct > 0 && <span>{pct}% do salário</span>}
                                  {pct > 0 && limit > 0 && ' · '}
                                  {limit > 0 && <span>R$ {limit.toLocaleString('pt-BR')}</span>}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenDialog(cat)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(cat.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}

            {/* Ungrouped expense categories */}
            {ungroupedExpenses.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center px-2 py-1.5 rounded bg-muted/80">
                  <span className="text-sm font-semibold">Outras</span>
                </div>
                {ungroupedExpenses.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 ml-2">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded flex items-center justify-center bg-destructive/10 text-destructive">
                        {renderCategoryIcon(cat.icon, 'h-3.5 w-3.5')}
                      </div>
                      <span className="text-sm font-medium">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenDialog(cat)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(cat.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
