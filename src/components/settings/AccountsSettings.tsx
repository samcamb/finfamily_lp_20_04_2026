import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useBankAccounts, useCreditCards, useWallets } from '@/hooks/usePaymentMethods';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Building2, CreditCard, Wallet, Pencil, Trash2, MoreVertical, Upload } from 'lucide-react';
import { ImportStatementDialog } from './ImportStatementDialog';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { BankAccountDialog } from './BankAccountDialog';
import { CreditCardDialog } from './CreditCardDialog';
import { WalletDialog } from './WalletDialog';
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { BankAccount, CreditCard as CreditCardType, Wallet as WalletType } from '@/hooks/usePaymentMethods';

type DialogType = 'bank' | 'card' | 'wallet' | null;
type DeleteType = { type: 'bank' | 'card' | 'wallet'; id: string; name: string } | null;
type ImportTarget = { type: 'bank' | 'card' | 'wallet'; id: string; name: string } | null;

export function AccountsSettings() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const { accounts, isLoading: accountsLoading, deleteAccount } = useBankAccounts();
  const { cards, isLoading: cardsLoading, deleteCard } = useCreditCards();
  const { wallets, isLoading: walletsLoading, deleteWallet } = useWallets();

  const [dialogType, setDialogType] = useState<DialogType>(null);
  const [editingBank, setEditingBank] = useState<BankAccount | null>(null);
  const [editingCard, setEditingCard] = useState<CreditCardType | null>(null);
  const [editingWallet, setEditingWallet] = useState<WalletType | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteType>(null);
  const [importTarget, setImportTarget] = useState<ImportTarget>(null);

  const isLoading = accountsLoading || cardsLoading || walletsLoading || !profile;

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    
    try {
      if (deleteConfirm.type === 'bank') await deleteAccount.mutateAsync(deleteConfirm.id);
      else if (deleteConfirm.type === 'card') await deleteCard.mutateAsync(deleteConfirm.id);
      else await deleteWallet.mutateAsync(deleteConfirm.id);
      
      toast({ title: 'Excluído com sucesso' });
    } catch (error: any) {
      toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
    } finally {
      setDeleteConfirm(null);
    }
  };

  const formatCurrency = (value: number) => 
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!profile.household_id) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Bank Accounts */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Contas Bancárias
            </CardTitle>
            <CardDescription>Gerencie suas contas de banco</CardDescription>
          </div>
          <Button size="sm" onClick={() => { setEditingBank(null); setDialogType('bank'); }}>
            <Plus className="h-4 w-4 mr-1" /> Adicionar
          </Button>
        </CardHeader>
        <CardContent>
          {accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nenhuma conta bancária cadastrada
            </p>
          ) : (
            <div className="space-y-2">
              {accounts.map((account) => (
                <div key={account.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Building2 className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{account.name}</p>
                      <p className="text-sm text-muted-foreground">{account.bank || 'Banco não informado'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-medium ${account.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(account.balance)}
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setImportTarget({ type: 'bank', id: account.id, name: account.name })}>
                          <Upload className="h-4 w-4 mr-2" /> Importar extrato
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setEditingBank(account); setDialogType('bank'); }}>
                          <Pencil className="h-4 w-4 mr-2" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-destructive" 
                          onClick={() => setDeleteConfirm({ type: 'bank', id: account.id, name: account.name })}
                        >
                          <Trash2 className="h-4 w-4 mr-2" /> Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Credit Cards */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Cartões de Crédito
            </CardTitle>
            <CardDescription>Gerencie seus cartões</CardDescription>
          </div>
          <Button size="sm" onClick={() => { setEditingCard(null); setDialogType('card'); }}>
            <Plus className="h-4 w-4 mr-1" /> Adicionar
          </Button>
        </CardHeader>
        <CardContent>
          {cards.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nenhum cartão de crédito cadastrado
            </p>
          ) : (
            <div className="space-y-2">
              {cards.map((card) => (
                <div key={card.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-orange-500/10 flex items-center justify-center">
                      <CreditCard className="h-5 w-5 text-orange-600" />
                    </div>
                    <div>
                      <p className="font-medium">{card.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {card.bank || 'Banco não informado'} • Fecha dia {card.closing_day} • Vence dia {card.due_day}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-sm text-muted-foreground">Limite: </span>
                      <span className="font-medium">{formatCurrency(card.credit_limit)}</span>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setImportTarget({ type: 'card', id: card.id, name: card.name })}>
                          <Upload className="h-4 w-4 mr-2" /> Importar fatura
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setEditingCard(card); setDialogType('card'); }}>
                          <Pencil className="h-4 w-4 mr-2" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-destructive" 
                          onClick={() => setDeleteConfirm({ type: 'card', id: card.id, name: card.name })}
                        >
                          <Trash2 className="h-4 w-4 mr-2" /> Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Wallets */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Carteiras
            </CardTitle>
            <CardDescription>Dinheiro físico ou outras formas de pagamento</CardDescription>
          </div>
          <Button size="sm" onClick={() => { setEditingWallet(null); setDialogType('wallet'); }}>
            <Plus className="h-4 w-4 mr-1" /> Adicionar
          </Button>
        </CardHeader>
        <CardContent>
          {wallets.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nenhuma carteira cadastrada
            </p>
          ) : (
            <div className="space-y-2">
              {wallets.map((wallet) => (
                <div key={wallet.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center">
                      <Wallet className="h-5 w-5 text-green-600" />
                    </div>
                    <p className="font-medium">{wallet.name}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-medium ${wallet.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(wallet.balance)}
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setImportTarget({ type: 'wallet', id: wallet.id, name: wallet.name })}>
                          <Upload className="h-4 w-4 mr-2" /> Importar lançamentos
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setEditingWallet(wallet); setDialogType('wallet'); }}>
                          <Pencil className="h-4 w-4 mr-2" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-destructive" 
                          onClick={() => setDeleteConfirm({ type: 'wallet', id: wallet.id, name: wallet.name })}
                        >
                          <Trash2 className="h-4 w-4 mr-2" /> Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialogs */}
      <BankAccountDialog
        open={dialogType === 'bank'}
        onOpenChange={(open) => !open && setDialogType(null)}
        account={editingBank}
        householdId={profile?.household_id || ''}
      />
      <CreditCardDialog
        open={dialogType === 'card'}
        onOpenChange={(open) => !open && setDialogType(null)}
        card={editingCard}
        householdId={profile?.household_id || ''}
      />
      <WalletDialog
        open={dialogType === 'wallet'}
        onOpenChange={(open) => !open && setDialogType(null)}
        wallet={editingWallet}
        householdId={profile?.household_id || ''}
      />

      {/* Import Statement Dialog */}
      {importTarget && (
        <ImportStatementDialog
          open={!!importTarget}
          onOpenChange={(open) => !open && setImportTarget(null)}
          accountType={importTarget.type}
          accountId={importTarget.id}
          accountName={importTarget.name}
        />
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{deleteConfirm?.name}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
