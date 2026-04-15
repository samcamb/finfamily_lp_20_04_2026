import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import finFamilyLogo from '@/assets/FinFamily_logo_horizontal.png';

const signupSchema = z.object({
  firstName: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  familyName: z.string().min(2, 'Nome da família deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});

type SignupForm = z.infer<typeof signupSchema>;

const DEFAULT_CATEGORIES = [
  // Despesas com porcentagens padrão
  { name: 'Fixas', icon: 'home', type: 'expense' as const, percentage: 40 },
  { name: 'Investimentos', icon: 'trending-up', type: 'expense' as const, percentage: 20 },
  { name: 'Wish List', icon: 'gift', type: 'expense' as const, percentage: 10 },
  { name: 'Transporte', icon: 'car', type: 'expense' as const, percentage: 20 },
  { name: 'Emergências', icon: 'shield', type: 'expense' as const, percentage: 10 },
  { name: 'Lazer', icon: 'gamepad-2', type: 'expense' as const, percentage: 40 },
  { name: 'Alimentação', icon: 'utensils', type: 'expense' as const, percentage: 30 },
  // Receitas padrão
  { name: 'Salário', icon: 'briefcase', type: 'income' as const, percentage: 0 },
  { name: 'Freelance', icon: 'laptop', type: 'income' as const, percentage: 0 },
  { name: 'Rendimentos', icon: 'bar-chart', type: 'income' as const, percentage: 0 },
  { name: 'Presente', icon: 'gift', type: 'income' as const, percentage: 0 },
  { name: 'Outros', icon: 'plus-circle', type: 'income' as const, percentage: 0 },
];

export default function NewAccount() {
  const [isLoading, setIsLoading] = useState(false);
  const { signUp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm<SignupForm>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (data: SignupForm) => {
    setIsLoading(true);
    try {
      // 1. Create user account
      const result = await signUp(data.email, data.password, data.firstName);
      if (result.error) throw result.error;
      
      const userId = result.data?.user?.id;
      if (!userId) throw new Error('Erro ao criar conta. Tente novamente.');

      // Wait for session to be established
      await new Promise(resolve => setTimeout(resolve, 500));

      // 2. Create household
      const { data: household, error: householdError } = await supabase
        .from('households')
        .insert({ name: data.familyName, created_by: userId })
        .select()
        .single();
      
      if (householdError) throw householdError;

      // 3. Update profile with household_id
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ household_id: household.id, first_name: data.firstName })
        .eq('id', userId);
      
      if (profileError) throw profileError;

      // 4. Assign parent role (ignore if already exists)
      await supabase
        .from('user_roles')
        .upsert(
          { user_id: userId, role: 'parent' as const },
          { onConflict: 'user_id,role' }
        );

      // Small delay to ensure profile update is visible to RLS
      await new Promise(resolve => setTimeout(resolve, 300));

      // 5. Create default categories
      const categories = DEFAULT_CATEGORIES.map(cat => ({
        name: cat.name,
        icon: cat.icon,
        type: cat.type,
        household_id: household.id,
      }));

      const { data: createdCategories, error: catError } = await supabase
        .from('categories')
        .insert(categories)
        .select();
      
      if (catError) throw catError;

      // 6. Create category budgets with default percentages for expense categories
      if (createdCategories) {
        const budgets = createdCategories
          .filter(cat => {
            const def = DEFAULT_CATEGORIES.find(d => d.name === cat.name);
            return def && def.type === 'expense' && def.percentage > 0;
          })
          .map(cat => {
            const def = DEFAULT_CATEGORIES.find(d => d.name === cat.name)!;
            return {
              category_id: cat.id,
              household_id: household.id,
              budget_percentage: def.percentage,
              monthly_limit: 0,
            };
          });

        if (budgets.length > 0) {
          await supabase.from('category_budgets').insert(budgets);
        }
      }

      toast({ title: 'Conta criada!', description: `Família "${data.familyName}" configurada com sucesso.` });
      
      // Force reload to ensure clean auth state with the new profile
      window.location.href = '/dashboard';
    } catch (error: any) {
      toast({ 
        title: 'Erro ao criar conta', 
        description: error.message || 'Algo deu errado', 
        variant: 'destructive' 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0a1120] p-4 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#d4af50]/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-[#d4af50]/3 rounded-full blur-3xl" />
      </div>

      <Link to="/" className="mb-8 relative z-10">
        <img src={finFamilyLogo} alt="FinFamily" className="h-12 w-auto object-contain" style={{ maxWidth: '200px' }} />
      </Link>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl shadow-black/30">
          <div className="text-center mb-6">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-[#d4af50] to-[#b8962e] flex items-center justify-center mb-4 shadow-lg shadow-[#d4af50]/20">
              <UserPlus className="h-7 w-7 text-[#0a1120]" />
            </div>
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
              Criar Nova Conta
            </h1>
            <p className="text-slate-400 mt-2 text-sm">
              Configure sua conta e família em um passo
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="firstName" className="text-slate-300 text-sm">Seu Nome</Label>
              <Input 
                id="firstName" 
                placeholder="João" 
                {...register('firstName')} 
                className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-[#d4af50]/50 focus-visible:border-[#d4af50]/50"
              />
              {errors.firstName && <p className="text-sm text-red-400">{errors.firstName.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="familyName" className="text-slate-300 text-sm">Nome da Família</Label>
              <Input 
                id="familyName" 
                placeholder="Família Pereira" 
                {...register('familyName')} 
                className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-[#d4af50]/50 focus-visible:border-[#d4af50]/50"
              />
              {errors.familyName && <p className="text-sm text-red-400">{errors.familyName.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-300 text-sm">Email</Label>
              <Input 
                id="email" 
                type="email" 
                placeholder="seu@email.com" 
                {...register('email')} 
                className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-[#d4af50]/50 focus-visible:border-[#d4af50]/50"
              />
              {errors.email && <p className="text-sm text-red-400">{errors.email.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-slate-300 text-sm">Senha</Label>
              <Input 
                id="password" 
                type="password" 
                placeholder="••••••" 
                {...register('password')} 
                className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-[#d4af50]/50 focus-visible:border-[#d4af50]/50"
              />
              {errors.password && <p className="text-sm text-red-400">{errors.password.message}</p>}
            </div>

            <Button 
              type="submit" 
              className="w-full bg-gradient-to-r from-[#d4af50] to-[#b8962e] text-[#0a1120] font-semibold hover:from-[#e0c068] hover:to-[#d4af50] transition-all duration-300 shadow-lg shadow-[#d4af50]/20 mt-2" 
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar Conta e Família
            </Button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-6">
            Já tem conta?{' '}
            <Link to="/auth" className="text-[#d4af50] font-medium hover:underline">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
