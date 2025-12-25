-- =============================================
-- PHASE 1: INVITE SYSTEM
-- =============================================

-- Create invites table
CREATE TABLE public.invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  invited_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired')),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;

-- Policies for invites
CREATE POLICY "Users can view invites for their household"
ON public.invites FOR SELECT
USING (household_id = get_user_household_id(auth.uid()) OR invited_by = auth.uid());

CREATE POLICY "Admins can create invites for their household"
ON public.invites FOR INSERT
WITH CHECK (
  household_id = get_user_household_id(auth.uid()) 
  AND has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can update invites in their household"
ON public.invites FOR UPDATE
USING (household_id = get_user_household_id(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete invites in their household"
ON public.invites FOR DELETE
USING (household_id = get_user_household_id(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

-- Allow anyone to read invite by code (for accepting invites during signup)
CREATE POLICY "Anyone can read pending invites by code"
ON public.invites FOR SELECT
USING (status = 'pending' AND expires_at > now());

-- =============================================
-- PHASE 2: BANK ACCOUNTS, CREDIT CARDS, WALLETS
-- =============================================

-- Create payment_method_type enum
CREATE TYPE public.payment_method_type AS ENUM ('bank_account', 'credit_card', 'wallet');

-- Create bank_accounts table
CREATE TABLE public.bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  bank TEXT,
  account_type TEXT DEFAULT 'checking',
  balance NUMERIC DEFAULT 0,
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view bank accounts in their household"
ON public.bank_accounts FOR SELECT
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert bank accounts in their household"
ON public.bank_accounts FOR INSERT
WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update bank accounts in their household"
ON public.bank_accounts FOR UPDATE
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete bank accounts in their household"
ON public.bank_accounts FOR DELETE
USING (household_id = get_user_household_id(auth.uid()));

-- Create credit_cards table
CREATE TABLE public.credit_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  bank TEXT,
  credit_limit NUMERIC DEFAULT 0,
  current_balance NUMERIC DEFAULT 0,
  closing_day INTEGER DEFAULT 1 CHECK (closing_day >= 1 AND closing_day <= 31),
  due_day INTEGER DEFAULT 10 CHECK (due_day >= 1 AND due_day <= 31),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.credit_cards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view credit cards in their household"
ON public.credit_cards FOR SELECT
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert credit cards in their household"
ON public.credit_cards FOR INSERT
WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update credit cards in their household"
ON public.credit_cards FOR UPDATE
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete credit cards in their household"
ON public.credit_cards FOR DELETE
USING (household_id = get_user_household_id(auth.uid()));

-- Create wallets table
CREATE TABLE public.wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  balance NUMERIC DEFAULT 0,
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view wallets in their household"
ON public.wallets FOR SELECT
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert wallets in their household"
ON public.wallets FOR INSERT
WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update wallets in their household"
ON public.wallets FOR UPDATE
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete wallets in their household"
ON public.wallets FOR DELETE
USING (household_id = get_user_household_id(auth.uid()));

-- Add payment method columns to transactions
ALTER TABLE public.transactions
ADD COLUMN payment_method_type public.payment_method_type,
ADD COLUMN payment_method_id UUID;

-- Create triggers for updated_at
CREATE TRIGGER update_bank_accounts_updated_at
BEFORE UPDATE ON public.bank_accounts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_credit_cards_updated_at
BEFORE UPDATE ON public.credit_cards
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_wallets_updated_at
BEFORE UPDATE ON public.wallets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();