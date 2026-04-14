import { useState, useEffect } from 'react';
import { useCategories } from '@/hooks/useCategories';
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
}

const DEFAULT_PERCENTAGES: Record<string, number> = {
  'Fixas': 40,
  'Investimentos': 20,
  'Wish List': 10,
  'Transporte': 20,
  'Emergências': 10,
  'Lazer': 40,
  'Alimentação': 30,
};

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
  });

  useEffect(() => {
    if (household?.monthly_salary) {
      setSalaryInput(String(household.monthly_salary));
    }
  }, [household?.monthly_salary]);

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');

  const invalidateCategories = () => {
    queryClient.invalidateQueries({ queryKey: ['categories'] });
  };

  const resetForm = () => {
    setFormData({ name: '', type: 'expense', icon: 'tag', monthlyLimit: '', budgetPercentage: '' });
    setEditingCategory(null);
  };

  const handleOpenDialog = (category?: typeof categories[0]) => {
    if (category) {
      setEditingCategory(category.id);
      const budget = getBudgetForCategory(category.id);
      setFormData({
        name: category.name,
        type: category.type,
        icon: category.icon || 'tag',
        monthlyLimit: budget ? String(budget.monthly_limit) : '',
        budgetPercentage: budget?.budget_percentage ? String(budget.budget_percentage) : (DEFAULT_PERCENTAGES[category.name] ? String(DEFAULT_PERCENTAGES[category.name]) : ''),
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
      if (editingCategory) {
        const { error } = await supabase
          .from('categories')
          .update({ name: formData.name.trim(), type: formData.type, icon: formData.icon })
          .eq('id', editingCategory);
        if (error) throw error;
        toast({ title: 'Categoria atualizada' });
      } else {
        const { data, error } = await supabase
          .from('categories')
          .insert({ name: formData.name.trim(), type: formData.type, icon: formData.icon, household_id: profile.household_id })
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

      invalidateCategories();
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

  const handleSaveSalary = async () => {
    const salary = parseFloat(salaryInput) || 0;
    try {
      await updateSalary.mutateAsync(salary);
      toast({ title: 'Salário atualizado' });
    } catch (error: any) {
      toast({ title: 'Erro ao salvar salário', description: error.message, variant: 'destructive' });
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
      // Save salary first
      await updateSalary.mutateAsync(salary);

      // For each expense category, calculate limit based on percentage
      for (const cat of expenseCategories) {
        const budget = getBudgetForCategory(cat.id);
        const pct = budget?.budget_percentage || DEFAULT_PERCENTAGES[cat.name] || 0;
        if (pct > 0) {
          const limit = Math.round((salary * pct) / 100);
          await upsertBudget.mutateAsync({ category_id: cat.id, monthly_limit: limit, budget_percentage: pct });
        }
      }

      toast({ title: 'Limites calculados!', description: `Limites atualizados com base no salário de R$ ${salary.toLocaleString('pt-BR')}` });
    } catch (error: any) {
      toast({ title: 'Erro ao calcular', description: error.message, variant: 'destructive' });
    } finally {
      setIsCalculating(false);
    }
  };

  const CategoryList = ({ items, type }: { items: typeof categories; type: CategoryType }) => (
    <div className="space-y-2">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          Nenhuma categoria de {type === 'income' ? 'receita' : 'despesa'}
        </p>
      ) : (
        items.map((category) => {
          const budget = getBudgetForCategory(category.id);
          const pct = budget?.budget_percentage || DEFAULT_PERCENTAGES[category.name] || 0;
          return (
            <div key={category.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-3">
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                  type === 'income' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                }`}>
                  {renderCategoryIcon(category.icon)}
                </div>
                <div>
                  <span className="font-medium">{category.name}</span>
                  {type === 'expense' && (
                    <p className="text-xs text-muted-foreground">
                      {pct > 0 && <span>{pct}% do salário</span>}
                      {pct > 0 && budget && budget.monthly_limit > 0 && ' · '}
                      {budget && budget.monthly_limit > 0 && <span>Limite: R$ {budget.monthly_limit.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}/mês</span>}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(category)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(category.id)} className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );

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
            Informe seu salário mensal e calcule os limites de cada categoria automaticamente com base nos percentuais definidos.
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
                placeholder="Ex: 5000.00"
                value={salaryInput}
                onChange={(e) => setSalaryInput(e.target.value)}
              />
            </div>
            <Button variant="outline" onClick={handleSaveSalary} disabled={updateSalary.isPending}>
              {updateSalary.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
            <Button onClick={handleCalculateLimits} disabled={isCalculating}>
              {isCalculating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Calculator className="mr-2 h-4 w-4" />}
              Calcular Limites
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Ao clicar em "Calcular Limites", os valores de cada categoria de despesa serão atualizados: Limite = Salário × Percentual.
          </p>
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
                          // Auto-calc limit if salary exists
                          const salary = household?.monthly_salary || 0;
                          if (salary > 0 && pct) {
                            const limit = Math.round((salary * parseFloat(pct)) / 100);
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
                    O percentual calcula o limite automaticamente com base no salário. Você pode editar o valor manualmente.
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
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-success">
              <TrendingUp className="h-5 w-5" />
              Receitas
            </CardTitle>
            <CardDescription>{incomeCategories.length} {incomeCategories.length === 1 ? 'categoria' : 'categorias'}</CardDescription>
          </CardHeader>
          <CardContent><CategoryList items={incomeCategories} type="income" /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <TrendingDown className="h-5 w-5" />
              Despesas
            </CardTitle>
            <CardDescription>{expenseCategories.length} {expenseCategories.length === 1 ? 'categoria' : 'categorias'}</CardDescription>
          </CardHeader>
          <CardContent><CategoryList items={expenseCategories} type="expense" /></CardContent>
        </Card>
      </div>
    </div>
  );
}
