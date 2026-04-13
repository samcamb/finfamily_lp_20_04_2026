import { useState } from 'react';
import { useCategories } from '@/hooks/useCategories';
import { useCategoryBudgets } from '@/hooks/useCategoryBudgets';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, TrendingUp, TrendingDown } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { IconPicker, renderCategoryIcon } from '@/components/ui/icon-picker';

type CategoryType = 'income' | 'expense';

interface CategoryFormData {
  name: string;
  type: CategoryType;
  icon: string;
  monthlyLimit: string;
}

export function CategoriesSettings() {
  const { profile } = useAuth();
  const { categories, isLoading, deleteCategory } = useCategories();
  const { budgets, upsertBudget, getBudgetForCategory } = useCategoryBudgets();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<CategoryFormData>({
    name: '',
    type: 'expense',
    icon: 'tag',
    monthlyLimit: '',
  });

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');

  const invalidateCategories = () => {
    queryClient.invalidateQueries({ queryKey: ['categories'] });
  };

  const resetForm = () => {
    setFormData({ name: '', type: 'expense', icon: 'tag', monthlyLimit: '' });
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

      // Save budget if expense category
      if (categoryId && formData.type === 'expense') {
        const limit = parseFloat(formData.monthlyLimit) || 0;
        await upsertBudget.mutateAsync({ category_id: categoryId, monthly_limit: limit });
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

  const CategoryList = ({ items, type }: { items: typeof categories; type: CategoryType }) => (
    <div className="space-y-2">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          Nenhuma categoria de {type === 'income' ? 'receita' : 'despesa'}
        </p>
      ) : (
        items.map((category) => {
          const budget = getBudgetForCategory(category.id);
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
                  {budget && budget.monthly_limit > 0 && (
                    <p className="text-xs text-muted-foreground">Limite: R$ {budget.monthly_limit.toFixed(0)}/mês</p>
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
                <div className="space-y-2">
                  <Label htmlFor="monthly-limit">Limite mensal (R$)</Label>
                  <Input
                    id="monthly-limit"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00 (sem limite)"
                    value={formData.monthlyLimit}
                    onChange={(e) => setFormData(prev => ({ ...prev, monthlyLimit: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">Deixe vazio ou 0 para sem limite</p>
                </div>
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
