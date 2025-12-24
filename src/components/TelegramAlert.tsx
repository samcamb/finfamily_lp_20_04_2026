import { AlertTriangle, MessageCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useState } from 'react';

const TELEGRAM_BOT_NAME = 'FinFamilyAI_Bot';

export function TelegramAlert() {
  const { user, profile } = useAuth();
  const [isDismissed, setIsDismissed] = useState(false);

  // Don't show if user is connected or dismissed
  if (profile?.telegram_chat_id || isDismissed) {
    return null;
  }

  const telegramDeepLink = user 
    ? `https://t.me/${TELEGRAM_BOT_NAME}?start=${user.id}`
    : `https://t.me/${TELEGRAM_BOT_NAME}`;

  return (
    <div className="bg-warning/10 border-b border-warning/20">
      <div className="container flex items-center justify-between gap-4 py-3 px-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center h-8 w-8 rounded-full bg-warning/20">
            <AlertTriangle className="h-4 w-4 text-warning" />
          </div>
          <p className="text-sm font-medium text-foreground">
            <span className="hidden sm:inline">⚠️ Ative a IA no Telegram para registrar gastos por foto ou áudio.</span>
            <span className="sm:hidden">Conecte ao Telegram</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            size="sm" 
            className="gap-2"
            onClick={() => window.open(telegramDeepLink, '_blank')}
          >
            <MessageCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Conectar Agora</span>
            <span className="sm:hidden">Conectar</span>
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            onClick={() => setIsDismissed(true)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
