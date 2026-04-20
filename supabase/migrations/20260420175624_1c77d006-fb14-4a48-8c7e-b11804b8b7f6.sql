-- Permitir que super-admins deletem households
CREATE POLICY "Super admins can delete households"
ON public.households
FOR DELETE
TO authenticated
USING (public.is_super_admin(auth.uid()));

-- Permitir que super-admins deletem profiles (cascade ao deletar usuário auth)
CREATE POLICY "Super admins can delete any profile"
ON public.profiles
FOR DELETE
TO authenticated
USING (public.is_super_admin(auth.uid()));