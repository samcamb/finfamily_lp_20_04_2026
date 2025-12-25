import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Copy, Check, Mail } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useInvites, Invite } from '@/hooks/useInvites';

const inviteSchema = z.object({
  email: z.string().email('Email inválido').max(255, 'Email muito longo'),
});

type InviteForm = z.infer<typeof inviteSchema>;

interface InviteMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InviteMemberDialog({ open, onOpenChange }: InviteMemberDialogProps) {
  const { toast } = useToast();
  const { createInvite } = useInvites();
  const [createdInvite, setCreatedInvite] = useState<Invite | null>(null);
  const [copied, setCopied] = useState(false);

  const { register, handleSubmit, formState: { errors }, reset } = useForm<InviteForm>({
    resolver: zodResolver(inviteSchema),
  });

  const onSubmit = async (data: InviteForm) => {
    try {
      const invite = await createInvite.mutateAsync(data.email);
      setCreatedInvite(invite);
      toast({
        title: 'Convite criado!',
        description: 'Compartilhe o código com o novo membro.'
      });
    } catch (error: any) {
      toast({
        title: 'Erro ao criar convite',
        description: error.message,
        variant: 'destructive'
      });
    }
  };

  const handleCopy = async () => {
    if (!createdInvite) return;
    await navigator.clipboard.writeText(createdInvite.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: 'Código copiado!' });
  };

  const handleClose = () => {
    reset();
    setCreatedInvite(null);
    setCopied(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Convidar Membro</DialogTitle>
          <DialogDescription>
            {createdInvite 
              ? 'Compartilhe este código com o novo membro' 
              : 'Envie um convite para adicionar alguém ao household'
            }
          </DialogDescription>
        </DialogHeader>

        {createdInvite ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-muted text-center">
              <p className="text-sm text-muted-foreground mb-2">Código do convite</p>
              <p className="text-3xl font-mono font-bold tracking-wider">{createdInvite.code}</p>
              <p className="text-xs text-muted-foreground mt-2">
                Válido por 7 dias • Para: {createdInvite.email}
              </p>
            </div>
            
            <div className="flex gap-2">
              <Button onClick={handleCopy} variant="outline" className="flex-1">
                {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                {copied ? 'Copiado!' : 'Copiar Código'}
              </Button>
              <Button onClick={handleClose}>Fechar</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email do novo membro</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  id="email" 
                  type="email" 
                  placeholder="membro@email.com"
                  className="pl-10"
                  {...register('email')} 
                />
              </div>
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createInvite.isPending}>
                {createInvite.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Criar Convite
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
