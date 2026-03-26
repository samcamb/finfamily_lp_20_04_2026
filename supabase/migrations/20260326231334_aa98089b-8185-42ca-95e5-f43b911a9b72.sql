
DROP POLICY IF EXISTS "Users can insert their own roles" ON public.user_roles;

CREATE POLICY "Users can insert their own member role"
ON public.user_roles AS PERMISSIVE FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND role = 'member'::app_role);
