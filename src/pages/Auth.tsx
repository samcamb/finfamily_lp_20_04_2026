import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Wallet, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useInviteCode } from '@/hooks/useInvites';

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
        // Check invite code if provided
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

        // If has invite, accept it (get user id from session)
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
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-8 animate-fade-in">
        <div className="text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-primary flex items-center justify-center mb-4">
            <Wallet className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">FinFamily AI</h1>
          <p className="text-muted-foreground mt-2">
            {isLogin ? 'Entre na sua conta' : 'Crie sua conta'}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {!isLogin && (
            <>
              <div className="space-y-2">
                <Label htmlFor="firstName">Seu nome</Label>
                <Input id="firstName" placeholder="João" {...register('firstName')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inviteCode">Código de convite (opcional)</Label>
                <Input id="inviteCode" placeholder="ABC123" {...register('inviteCode')} className="font-mono uppercase" />
                <p className="text-xs text-muted-foreground">Se você recebeu um convite, insira o código aqui</p>
              </div>
            </>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="seu@email.com" {...register('email')} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" type="password" placeholder="••••••" {...register('password')} />
            {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isLogin ? 'Entrar' : 'Criar Conta'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          {isLogin ? 'Não tem conta?' : 'Já tem conta?'}{' '}
          <button onClick={() => setIsLogin(!isLogin)} className="text-primary font-medium hover:underline">
            {isLogin ? 'Criar conta' : 'Entrar'}
          </button>
        </p>
      </div>
    </div>
  );
}
