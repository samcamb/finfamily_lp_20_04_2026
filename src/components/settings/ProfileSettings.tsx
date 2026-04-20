import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Moon, Sun, MessageCircle, Unlink } from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { TELEGRAM_BOT_NAME } from '@/lib/constants';

export function ProfileSettings() {
  const { profile, user, refreshProfile } = useAuth();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const [isLoading, setIsLoading] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [firstName, setFirstName] = useState(profile?.first_name || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '');

  const handleDisconnectTelegram = async () => {
    if (!user) return;
    setIsDisconnecting(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ telegram_chat_id: null })
        .eq('id', user.id);
      if (error) throw error;
      await refreshProfile();
      toast({ title: 'Telegram desconectado', description: 'Você pode conectar a outra conta agora.' });
    } catch (error: any) {
      toast({ title: 'Erro ao desconectar', description: error.message, variant: 'destructive' });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const maskedChatId = profile?.telegram_chat_id
    ? `••••${profile.telegram_chat_id.slice(-4)}`
    : null;

  const telegramDeepLink = user
    ? `https://t.me/${TELEGRAM_BOT_NAME}?start=${user.id}`
    : `https://t.me/${TELEGRAM_BOT_NAME}`;

  const handleSave = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          first_name: firstName.trim(),
          avatar_url: avatarUrl.trim() || null
        })
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      toast({
        title: 'Perfil atualizado',
        description: 'Suas informações foram salvas com sucesso.'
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

  const initials = firstName
    ? firstName.charAt(0).toUpperCase()
    : user?.email?.charAt(0).toUpperCase() || '?';

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Perfil</CardTitle>
          <CardDescription>
            Gerencie suas informações pessoais
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-6">
            <Avatar className="h-20 w-20">
              <AvatarImage src={avatarUrl} alt={firstName} />
              <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-2">
              <Label htmlFor="avatar-url">URL do Avatar</Label>
              <div className="flex gap-2">
                <Input
                  id="avatar-url"
                  placeholder="https://exemplo.com/avatar.jpg"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Cole a URL de uma imagem para usar como avatar
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="first-name">Nome</Label>
            <Input
              id="first-name"
              placeholder="Seu nome"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={user?.email || ''} disabled className="bg-muted" />
            <p className="text-xs text-muted-foreground">
              O email não pode ser alterado
            </p>
          </div>

          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar Alterações
          </Button>
        </CardContent>
      </Card>

      {/* Theme Settings Card */}
      <Card>
        <CardHeader>
          <CardTitle>Aparência</CardTitle>
          <CardDescription>
            Personalize a aparência do aplicativo
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Label>Tema</Label>
            <div className="grid grid-cols-3 gap-3">
              <Button
                variant={theme === 'light' ? 'default' : 'outline'}
                className={cn(
                  "flex flex-col items-center gap-2 h-auto py-4",
                  theme === 'light' && "ring-2 ring-primary"
                )}
                onClick={() => setTheme('light')}
              >
                <Sun className="h-5 w-5" />
                <span className="text-xs">Claro</span>
              </Button>
              <Button
                variant={theme === 'dark' ? 'default' : 'outline'}
                className={cn(
                  "flex flex-col items-center gap-2 h-auto py-4",
                  theme === 'dark' && "ring-2 ring-primary"
                )}
                onClick={() => setTheme('dark')}
              >
                <Moon className="h-5 w-5" />
                <span className="text-xs">Escuro</span>
              </Button>
              <Button
                variant={theme === 'system' ? 'default' : 'outline'}
                className={cn(
                  "flex flex-col items-center gap-2 h-auto py-4",
                  theme === 'system' && "ring-2 ring-primary"
                )}
                onClick={() => setTheme('system')}
              >
                <div className="flex">
                  <Sun className="h-4 w-4" />
                  <Moon className="h-4 w-4 -ml-1" />
                </div>
                <span className="text-xs">Sistema</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Telegram Connection Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            Conexão Telegram
          </CardTitle>
          <CardDescription>
            Gerencie a conexão da sua conta com o bot do Telegram
          </CardDescription>
        </CardHeader>
        <CardContent>
          {profile?.telegram_chat_id ? (
            <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-muted/50">
              <div className="space-y-1">
                <p className="text-sm font-medium">Conectado</p>
                <p className="text-xs text-muted-foreground font-mono">
                  Chat ID: {maskedChatId}
                </p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" disabled={isDisconnecting}>
                    {isDisconnecting ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Unlink className="h-4 w-4 mr-2" />
                    )}
                    Desconectar
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Desconectar Telegram?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Isto vai liberar este chat para conectar em outra conta. Você
                      precisará reconectar via deep link para continuar registrando
                      gastos pelo bot.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDisconnectTelegram}>
                      Desconectar
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-muted/50">
              <div className="space-y-1">
                <p className="text-sm font-medium">Não conectado</p>
                <p className="text-xs text-muted-foreground">
                  Conecte ao @{TELEGRAM_BOT_NAME} para registrar gastos por foto, áudio ou texto.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => window.open(telegramDeepLink, '_blank')}
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                Conectar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
