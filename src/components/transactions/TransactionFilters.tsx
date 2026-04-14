import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Category } from '@/hooks/useCategories';
import { Member } from '@/hooks/useMembers';
import { BankAccount, CreditCard, Wallet } from '@/hooks/usePaymentMethods';
import { Search, Building2, CreditCard as CreditCardIcon, Wallet as WalletIcon } from 'lucide-react';

interface TransactionFiltersProps {
  memberId: string;
  onMemberChange: (memberId: string) => void;
  categoryId: string;
  onCategoryChange: (categoryId: string) => void;
  paymentMethodId: string;
  onPaymentMethodChange: (id: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  members: Member[];
  categories: Category[];
  accounts: BankAccount[];
  cards: CreditCard[];
  wallets: Wallet[];
}

export function TransactionFilters({
  memberId,
  onMemberChange,
  categoryId,
  onCategoryChange,
  paymentMethodId,
  onPaymentMethodChange,
  searchQuery,
  onSearchChange,
  members,
  categories,
  accounts,
  cards,
  wallets,
}: TransactionFiltersProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {/* Search */}
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por descrição, valor..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Payment Method */}
      <Select value={paymentMethodId || 'all'} onValueChange={(v) => onPaymentMethodChange(v === 'all' ? '' : v)}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="Conta/Cartão" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as contas</SelectItem>
          {accounts.length > 0 && (
            <>
              <SelectItem value="header-bank" disabled className="font-semibold text-muted-foreground">
                <span className="flex items-center gap-1"><Building2 className="h-3 w-3" /> Bancos</span>
              </SelectItem>
              {accounts.map((acc) => (
                <SelectItem key={acc.id} value={acc.id}>
                  <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{acc.name}</span>
                </SelectItem>
              ))}
            </>
          )}
          {cards.length > 0 && (
            <>
              <SelectItem value="header-card" disabled className="font-semibold text-muted-foreground">
                <span className="flex items-center gap-1"><CreditCardIcon className="h-3 w-3" /> Cartões</span>
              </SelectItem>
              {cards.map((card) => (
                <SelectItem key={card.id} value={card.id}>
                  <span className="flex items-center gap-1"><CreditCardIcon className="h-3 w-3" />{card.name}</span>
                </SelectItem>
              ))}
            </>
          )}
          {wallets.length > 0 && (
            <>
              <SelectItem value="header-wallet" disabled className="font-semibold text-muted-foreground">
                <span className="flex items-center gap-1"><WalletIcon className="h-3 w-3" /> Carteiras</span>
              </SelectItem>
              {wallets.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  <span className="flex items-center gap-1"><WalletIcon className="h-3 w-3" />{w.name}</span>
                </SelectItem>
              ))}
            </>
          )}
        </SelectContent>
      </Select>

      {/* Category */}
      <Select value={categoryId || 'all'} onValueChange={(v) => onCategoryChange(v === 'all' ? '' : v)}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Categoria" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas</SelectItem>
          {categories.map((cat) => (
            <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Member */}
      <Select value={memberId || 'all'} onValueChange={(v) => onMemberChange(v === 'all' ? '' : v)}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Membro" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          {members.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              {member.first_name || 'Sem nome'}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
