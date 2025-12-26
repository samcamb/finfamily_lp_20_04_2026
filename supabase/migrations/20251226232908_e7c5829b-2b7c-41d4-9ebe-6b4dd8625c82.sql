-- 1. Add SELECT policy for admins to view roles in household
CREATE POLICY "Admins can view roles in their household"
ON public.user_roles
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = user_roles.user_id
    AND p.household_id = get_user_household_id(auth.uid())
  )
  AND is_parent_or_admin(auth.uid())
);

-- 2. Add owner_id column to wallets table
ALTER TABLE public.wallets 
ADD COLUMN owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 3. Create index for owner_id lookups
CREATE INDEX idx_wallets_owner_id ON public.wallets(owner_id);

-- 4. Drop existing wallets RLS policies to recreate with owner logic
DROP POLICY IF EXISTS "Users can view wallets in their household" ON public.wallets;
DROP POLICY IF EXISTS "Users can insert wallets in their household" ON public.wallets;
DROP POLICY IF EXISTS "Users can update wallets in their household" ON public.wallets;
DROP POLICY IF EXISTS "Users can delete wallets in their household" ON public.wallets;

-- 5. Recreate wallets RLS policies with owner logic
-- Parents/admins can see all wallets, children can only see their own OR those they have permission for
CREATE POLICY "Wallets view policy"
ON public.wallets
FOR SELECT
USING (
  household_id = get_user_household_id(auth.uid())
  AND (
    is_parent_or_admin(auth.uid())
    OR owner_id = auth.uid()
    OR can_view_payment_method(auth.uid(), 'wallet'::payment_method_type, id)
  )
);

-- Parents/admins can insert wallets
CREATE POLICY "Wallets insert policy"
ON public.wallets
FOR INSERT
WITH CHECK (
  household_id = get_user_household_id(auth.uid())
  AND is_parent_or_admin(auth.uid())
);

-- Parents/admins can update any wallet, children can update their own
CREATE POLICY "Wallets update policy"
ON public.wallets
FOR UPDATE
USING (
  household_id = get_user_household_id(auth.uid())
  AND (
    is_parent_or_admin(auth.uid())
    OR owner_id = auth.uid()
  )
);

-- Parents/admins can delete wallets
CREATE POLICY "Wallets delete policy"
ON public.wallets
FOR DELETE
USING (
  household_id = get_user_household_id(auth.uid())
  AND is_parent_or_admin(auth.uid())
);

-- 6. Update bank_accounts RLS for permission-based access for children
DROP POLICY IF EXISTS "Users can view bank accounts in their household" ON public.bank_accounts;

CREATE POLICY "Bank accounts view policy"
ON public.bank_accounts
FOR SELECT
USING (
  household_id = get_user_household_id(auth.uid())
  AND (
    is_parent_or_admin(auth.uid())
    OR can_view_payment_method(auth.uid(), 'bank_account'::payment_method_type, id)
  )
);

-- 7. Update credit_cards RLS for permission-based access for children
DROP POLICY IF EXISTS "Users can view credit cards in their household" ON public.credit_cards;

CREATE POLICY "Credit cards view policy"
ON public.credit_cards
FOR SELECT
USING (
  household_id = get_user_household_id(auth.uid())
  AND (
    is_parent_or_admin(auth.uid())
    OR can_view_payment_method(auth.uid(), 'credit_card'::payment_method_type, id)
  )
);