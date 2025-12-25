-- Nova política: permitir que usuário aceite convite pelo seu email
-- Primeiro, verificar emails via função segura

CREATE OR REPLACE FUNCTION public.get_user_email(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM auth.users WHERE id = _user_id
$$;

-- Política para permitir que usuário aceite convite destinado ao seu email
CREATE POLICY "Users can accept invites sent to their email"
ON public.invites
FOR UPDATE
USING (
  status = 'pending' 
  AND email = get_user_email(auth.uid())
)
WITH CHECK (
  status = 'accepted'
  AND email = get_user_email(auth.uid())
);