import { useImpersonation } from '@/contexts/ImpersonationContext';
import { Button } from '@/components/ui/button';
import { Shield, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function ImpersonationBanner() {
  const { isImpersonating, activeHouseholdName, exit } = useImpersonation();
  const navigate = useNavigate();

  if (!isImpersonating) return null;

  const handleExit = () => {
    exit();
    navigate('/admin');
  };

  return (
    <div className="sticky top-0 z-40 bg-warning text-warning-foreground border-b border-warning/40">
      <div className="px-4 py-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-sm font-medium min-w-0">
          <Shield className="h-4 w-4 shrink-0" />
          <span className="truncate">
            Atuando como Personal Banker em{' '}
            <span className="font-semibold">{activeHouseholdName || 'família'}</span>
          </span>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleExit}
          className="h-7 bg-background/20 border-warning-foreground/30 text-warning-foreground hover:bg-background/40"
        >
          <X className="h-3.5 w-3.5 mr-1" />
          Sair do modo banker
        </Button>
      </div>
    </div>
  );
}
