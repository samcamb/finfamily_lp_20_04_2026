
-- 1. Households UPDATE: permitir parent também
DROP POLICY IF EXISTS "Admins can update their household" ON public.households;
CREATE POLICY "Parents and admins can update their household"
ON public.households FOR UPDATE TO authenticated
USING (id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));

-- 2. Invites INSERT: permitir parent
DROP POLICY IF EXISTS "Admins can create invites for their household" ON public.invites;
CREATE POLICY "Parents can create invites for their household"
ON public.invites FOR INSERT TO authenticated
WITH CHECK (household_id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));

-- 3. Invites DELETE: permitir parent
DROP POLICY IF EXISTS "Admins can delete invites in their household" ON public.invites;
CREATE POLICY "Parents can delete invites in their household"
ON public.invites FOR DELETE TO authenticated
USING (household_id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));

-- 4. Invites UPDATE: permitir parent
DROP POLICY IF EXISTS "Admins can update invites in their household" ON public.invites;
CREATE POLICY "Parents can update invites in their household"
ON public.invites FOR UPDATE TO authenticated
USING (household_id = get_user_household_id(auth.uid()) AND is_parent_or_admin(auth.uid()));
