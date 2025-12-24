import { Receipt, MessageCircle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  showTelegramHint?: boolean;
}

export function EmptyState({ 
  title = "Nada por aqui ainda!",
  description = "Envie uma foto de recibo ou áudio para o nosso Bot no Telegram para começar.",
  actionLabel = "Adicionar Transação",
  onAction,
  showTelegramHint = true
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center animate-fade-in">
      <div className="relative mb-6">
        <div className="h-24 w-24 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Receipt className="h-12 w-12 text-primary" />
        </div>
        {showTelegramHint && (
          <div className="absolute -bottom-2 -right-2 h-10 w-10 rounded-full bg-info flex items-center justify-center shadow-lg">
            <MessageCircle className="h-5 w-5 text-info-foreground" />
          </div>
        )}
      </div>
      
      <h3 className="text-xl font-semibold text-foreground mb-2">
        {title}
      </h3>
      <p className="text-muted-foreground max-w-sm mb-6">
        {description}
      </p>
      
      {onAction && (
        <Button onClick={onAction} className="gap-2">
          <Plus className="h-4 w-4" />
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
