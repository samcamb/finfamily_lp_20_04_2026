import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import finFamilyLogo from '@/assets/FinFamily_logo_horizontal.png';

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Auth() {
  const [isLoading, setIsLoading] = useState(false);
  const { signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    try {
      const { error } = await signIn(data.email, data.password);
      if (error) throw error;
      navigate('/dashboard');
    } catch (error: any) {
      toast({ 
        title: 'Erro', 
        description: error.message || 'Email ou senha incorretos', 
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
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
              Bem-vindo de volta
            </h1>
            <p className="text-slate-400 mt-2 text-sm">
              Entre na sua conta para continuar
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
              Entrar
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
