-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Users can insert their own member role" ON public.user_roles;

-- Create new policy allowing self-insert of member OR admin role
CREATE POLICY "Users can insert their own role on signup"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND role IN ('admin'::app_role, 'member'::app_role)
);