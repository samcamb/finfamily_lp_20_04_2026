import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useHousehold } from '@/hooks/useHousehold';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export default function Onboarding() {
  const [familyName, setFamilyName] = useState('');
  const { createHousehold } = useHousehold();
  const { toast } = useToast();
  const { refreshProfile, profile, isLoading } = useAuth();
  const navigate = useNavigate();

  // Se usuário já tem household (via convite), redirecionar para dashboard
  useEffect(() => {
    if (!isLoading && profile?.household_id) {
      navigate('/dashboard');
    }
  }, [profile, isLoading, navigate]);

  const handleCreate = async () => {
    if (!familyName.trim()) {
      toast({ title: 'Digite o nome da família', variant: 'destructive' });
      return;
    }
    try {
      await createHousehold.mutateAsync(familyName);
      await refreshProfile();
      toast({ title: 'Família criada!', description: 'Você agora é o administrador.' });
      navigate('/dashboard');
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-8 animate-fade-in">
        <div className="text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-primary flex items-center justify-center mb-4">
            <Users className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">Criar sua Família</h1>
          <p className="text-muted-foreground mt-2">Dê um nome para o grupo familiar</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="familyName">Nome da Família</Label>
            <Input 
              id="familyName" 
              placeholder="Ex: Família Pereira" 
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
            />
          </div>
          <Button 
            onClick={handleCreate} 
            className="w-full" 
            disabled={createHousehold.isPending}
          >
            {createHousehold.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar Família
          </Button>
        </div>
      </div>
    </div>
  );
}
