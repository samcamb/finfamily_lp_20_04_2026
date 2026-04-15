ALTER TYPE public.plan_tier ADD VALUE IF NOT EXISTS 'master';

DROP POLICY IF EXISTS "Users can insert their own role on signup" ON public.user_roles;
CREATE POLICY "Users can insert their own role on signup"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid() AND role IN ('admin'::app_role, 'member'::app_role, 'parent'::app_role)
);