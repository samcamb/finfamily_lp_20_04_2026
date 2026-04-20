import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffectiveHousehold } from '@/hooks/useEffectiveHousehold';

export interface BankAccount {
  id: string;
  name: string;
  bank: string | null;
  account_type: string;
  balance: number;
  household_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreditCard {
  id: string;
  name: string;
  bank: string | null;
  credit_limit: number;
  current_balance: number;
  closing_day: number;
  due_day: number;
  household_id: string;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  id: string;
  name: string;
  balance: number;
  household_id: string;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentMethod = 
  | { type: 'bank_account'; data: BankAccount }
  | { type: 'credit_card'; data: CreditCard }
  | { type: 'wallet'; data: Wallet };

export function useBankAccounts() {
  const { effectiveHouseholdId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['bank_accounts', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data, error } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('household_id', effectiveHouseholdId)
        .order('name');
      
      if (error) throw error;
      return data as BankAccount[];
    },
    enabled: !!effectiveHouseholdId
  });

  const createAccount = useMutation({
    mutationFn: async (account: Omit<BankAccount, 'id' | 'created_at' | 'updated_at' | 'household_id'> & { household_id?: string }) => {
      if (!effectiveHouseholdId) throw new Error('Aguarde o carregamento da família e tente novamente.');

      const { data, error } = await supabase
        .from('bank_accounts')
        .insert({ ...account, household_id: effectiveHouseholdId, acted_by_admin_id: actedByAdminId })
        .select()
        .single();
      
      if (error) throw error;
      return data as BankAccount;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bank_accounts'] })
  });

  const updateAccount = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<BankAccount> & { id: string }) => {
      const patch: any = { ...updates };
      if (actedByAdminId) patch.acted_by_admin_id = actedByAdminId;
      const { data, error } = await supabase
        .from('bank_accounts')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as BankAccount;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bank_accounts'] })
  });

  const deleteAccount = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('bank_accounts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bank_accounts'] })
  });

  return { accounts, isLoading, createAccount, updateAccount, deleteAccount };
}

export function useCreditCards() {
  const { effectiveHouseholdId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const { data: cards = [], isLoading } = useQuery({
    queryKey: ['credit_cards', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data, error } = await supabase
        .from('credit_cards')
        .select('*')
        .eq('household_id', effectiveHouseholdId)
        .order('name');
      
      if (error) throw error;
      return data as CreditCard[];
    },
    enabled: !!effectiveHouseholdId
  });

  const createCard = useMutation({
    mutationFn: async (card: Omit<CreditCard, 'id' | 'created_at' | 'updated_at' | 'household_id'> & { household_id?: string }) => {
      if (!effectiveHouseholdId) throw new Error('Aguarde o carregamento da família e tente novamente.');

      const { data, error } = await supabase
        .from('credit_cards')
        .insert({ ...card, household_id: effectiveHouseholdId, acted_by_admin_id: actedByAdminId })
        .select()
        .single();
      
      if (error) throw error;
      return data as CreditCard;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['credit_cards'] })
  });

  const updateCard = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CreditCard> & { id: string }) => {
      const patch: any = { ...updates };
      if (actedByAdminId) patch.acted_by_admin_id = actedByAdminId;
      const { data, error } = await supabase
        .from('credit_cards')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as CreditCard;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['credit_cards'] })
  });

  const deleteCard = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('credit_cards').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['credit_cards'] })
  });

  return { cards, isLoading, createCard, updateCard, deleteCard };
}

export function useWallets() {
  const { effectiveHouseholdId, actedByAdminId } = useEffectiveHousehold();
  const queryClient = useQueryClient();

  const { data: wallets = [], isLoading } = useQuery({
    queryKey: ['wallets', effectiveHouseholdId],
    queryFn: async () => {
      if (!effectiveHouseholdId) return [];
      
      const { data, error } = await supabase
        .from('wallets')
        .select('*')
        .eq('household_id', effectiveHouseholdId)
        .order('name');
      
      if (error) throw error;
      return data as Wallet[];
    },
    enabled: !!effectiveHouseholdId
  });

  const createWallet = useMutation({
    mutationFn: async (wallet: Omit<Wallet, 'id' | 'created_at' | 'updated_at' | 'household_id'> & { household_id?: string }) => {
      if (!effectiveHouseholdId) throw new Error('Aguarde o carregamento da família e tente novamente.');

      const { data, error } = await supabase
        .from('wallets')
        .insert({ ...wallet, household_id: effectiveHouseholdId, acted_by_admin_id: actedByAdminId })
        .select()
        .single();
      
      if (error) throw error;
      return data as Wallet;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallets'] })
  });

  const updateWallet = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Wallet> & { id: string }) => {
      const patch: any = { ...updates };
      if (actedByAdminId) patch.acted_by_admin_id = actedByAdminId;
      const { data, error } = await supabase
        .from('wallets')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as Wallet;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallets'] })
  });

  const deleteWallet = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('wallets').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallets'] })
  });

  return { wallets, isLoading, createWallet, updateWallet, deleteWallet };
}

// Combined hook for all payment methods
export function useAllPaymentMethods() {
  const { accounts, isLoading: accountsLoading } = useBankAccounts();
  const { cards, isLoading: cardsLoading } = useCreditCards();
  const { wallets, isLoading: walletsLoading } = useWallets();

  const allMethods: PaymentMethod[] = [
    ...accounts.map(a => ({ type: 'bank_account' as const, data: a })),
    ...cards.map(c => ({ type: 'credit_card' as const, data: c })),
    ...wallets.map(w => ({ type: 'wallet' as const, data: w })),
  ];

  return {
    allMethods,
    accounts,
    cards,
    wallets,
    isLoading: accountsLoading || cardsLoading || walletsLoading
  };
}
