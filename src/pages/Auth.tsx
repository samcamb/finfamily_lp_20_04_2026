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
import { useInviteCode } from '@/hooks/useInvites';
import finFamilyLogo from '@/assets/FinFamily_logo_horizontal.png';

const authSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
  firstName: z.string().optional(),
  inviteCode: z.string().optional(),
});

type AuthForm = z.infer<typeof authSchema>;

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signUp, refreshProfile } = useAuth();
  const { verifyCode, acceptInvite } = useInviteCode();
  const { toast } = useToast();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm<AuthForm>({
    resolver: zodResolver(authSchema),
  });

  const onSubmit = async (data: AuthForm) => {
    setIsLoading(true);
    try {
      if (isLogin) {
        const { error } = await signIn(data.email, data.password);
        if (error) throw error;
        navigate('/dashboard');
      } else {
        let invite = null;
        if (data.inviteCode?.trim()) {
          invite = await verifyCode(data.inviteCode.trim());
          if (!invite) {
            toast({ title: 'Código inválido', description: 'O código de convite é inválido ou expirou.', variant: 'destructive' });
            setIsLoading(false);
            return;
          }
        }

        const result = await signUp(data.email, data.password, data.firstName);
        if (result.error) throw result.error;

        if (invite && result.data?.user?.id) {
          await acceptInvite(invite.id, result.data.user.id, data.email);
          await refreshProfile();
          toast({ title: 'Bem-vindo!', description: `Você entrou na família!` });
          navigate('/dashboard');
        } else {
          toast({ title: 'Conta criada!', description: 'Bem-vindo ao FinFamily AI.' });
          navigate('/onboarding');
        }
      }
    } catch (error: any) {
      toast({ 
        title: 'Erro', 
        description: error.message || 'Algo deu errado', 
        variant: 'destructive' 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0a1120] p-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#d4af50]/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-[#d4af50]/3 rounded-full blur-3xl" />
      </div>

      {/* Logo */}
      <Link to="/" className="mb-8 relative z-10">
        <img src={finFamilyLogo} alt="FinFamily" className="h-12 w-auto object-contain" style={{ maxWidth: '200px' }} />
      </Link>

      {/* Card */}
      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl shadow-black/30">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
              {isLogin ? 'Bem-vindo de volta' : 'Crie sua conta'}
            </h1>
            <p className="text-slate-400 mt-2 text-sm">
              {isLogin ? 'Entre na sua conta para continuar' : 'Comece a organizar suas finanças'}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {!isLogin && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="firstName" className="text-slate-300 text-sm">Seu nome</Label>
                  <Input 
                    id="firstName" 
                    placeholder="João" 
                    {...register('firstName')} 
                    className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-[#d4af50]/50 focus-visible:border-[#d4af50]/50"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="inviteCode" className="text-slate-300 text-sm">Código de convite (opcional)</Label>
                  <Input 
                    id="inviteCode" 
                    placeholder="ABC123" 
                    {...register('inviteCode')} 
                    className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-[#d4af50]/50 focus-visible:border-[#d4af50]/50 font-mono uppercase"
                  />
                  <p className="text-xs text-slate-500">Se você recebeu um convite, insira o código aqui</p>
                </div>
              </>
            )}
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
              {isLogin ? 'Entrar' : 'Criar Conta'}
            </Button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-6">
            {isLogin ? 'Não tem conta?' : 'Já tem conta?'}{' '}
            <button onClick={() => setIsLogin(!isLogin)} className="text-[#d4af50] font-medium hover:underline">
              {isLogin ? 'Criar conta' : 'Entrar'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
