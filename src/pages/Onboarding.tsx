import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Users, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useHousehold } from '@/hooks/useHousehold';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import finFamilyLogo from '@/assets/FinFamily_logo_horizontal.png';

export default function Onboarding() {
  const [familyName, setFamilyName] = useState('');
  const { createHousehold } = useHousehold();
  const { toast } = useToast();
  const { refreshProfile, profile, isLoading } = useAuth();
  const navigate = useNavigate();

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
      toast({ title: 'Família criada!', description: 'Você agora é responsável pela família.' });
      navigate('/dashboard');
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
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
            <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-[#d4af50] to-[#b8962e] flex items-center justify-center mb-4 shadow-lg shadow-[#d4af50]/20">
              <Users className="h-8 w-8 text-[#0a1120]" />
            </div>
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
              Criar sua Família
            </h1>
            <p className="text-slate-400 mt-2 text-sm">Dê um nome para o grupo familiar</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="familyName" className="text-slate-300 text-sm">Nome da Família</Label>
              <Input 
                id="familyName" 
                placeholder="Ex: Família Pereira" 
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-[#d4af50]/50 focus-visible:border-[#d4af50]/50"
              />
            </div>
            <Button 
              onClick={handleCreate} 
              className="w-full bg-gradient-to-r from-[#d4af50] to-[#b8962e] text-[#0a1120] font-semibold hover:from-[#e0c068] hover:to-[#d4af50] transition-all duration-300 shadow-lg shadow-[#d4af50]/20" 
              disabled={createHousehold.isPending}
            >
              {createHousehold.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar Família
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
