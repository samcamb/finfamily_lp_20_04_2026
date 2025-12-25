import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, MessageCircle, CheckCircle, XCircle, ExternalLink } from 'lucide-react';

export function NotificationsSettings() {
  const { profile, user, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState(profile?.telegram_chat_id || '');

  const isConnected = !!profile?.telegram_chat_id;

  const handleSave = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          telegram_chat_id: telegramChatId.trim() || null
        })
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      toast({
        title: 'Configurações salvas',
        description: telegramChatId.trim() 
          ? 'Telegram conectado com sucesso.'
          : 'Telegram desconectado.'
      });
    } catch (error: any) {
      toast({
        title: 'Erro ao salvar',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setTelegramChatId('');
    await handleSave();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-info" />
                Telegram
              </CardTitle>
              <CardDescription>
                Receba notificações e adicione transações via Telegram
              </CardDescription>
            </div>
            <Badge variant={isConnected ? 'default' : 'secondary'}>
              {isConnected ? (
                <><CheckCircle className="h-3 w-3 mr-1" /> Conectado</>
              ) : (
                <><XCircle className="h-3 w-3 mr-1" /> Não conectado</>
              )}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg border p-4 bg-muted/30">
            <h4 className="font-medium mb-2">Como conectar:</h4>
            <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
              <li>Abra o Telegram e busque pelo bot</li>
              <li>Envie o comando <code className="bg-muted px-1 rounded">/start</code></li>
              <li>O bot vai responder com seu Chat ID</li>
              <li>Cole o Chat ID no campo abaixo</li>
            </ol>
          </div>

          <div className="space-y-2">
            <Label htmlFor="telegram-chat-id">Chat ID do Telegram</Label>
            <Input
              id="telegram-chat-id"
              placeholder="Ex: 123456789"
              value={telegramChatId}
              onChange={(e) => setTelegramChatId(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              O Chat ID é um número único que identifica sua conversa com o bot
            </p>
          </div>

          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isConnected ? 'Atualizar' : 'Conectar'}
            </Button>
            {isConnected && (
              <Button 
                variant="outline" 
                onClick={handleDisconnect}
                disabled={isLoading}
              >
                Desconectar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preferências de Notificação</CardTitle>
          <CardDescription>
            Configure quais notificações você deseja receber
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div>
                <p className="font-medium">Resumo diário</p>
                <p className="text-sm text-muted-foreground">
                  Receba um resumo das transações do dia
                </p>
              </div>
              <Badge variant="secondary">Em breve</Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div>
                <p className="font-medium">Nova transação</p>
                <p className="text-sm text-muted-foreground">
                  Seja notificado quando alguém adicionar uma transação
                </p>
              </div>
              <Badge variant="secondary">Em breve</Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div>
                <p className="font-medium">Limite de gastos</p>
                <p className="text-sm text-muted-foreground">
                  Alerta quando atingir um limite de gastos
                </p>
              </div>
              <Badge variant="secondary">Em breve</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
