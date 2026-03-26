
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Anyone can read pending invites by code" ON public.invites;

-- Recreate with authentication required
CREATE POLICY "Authenticated users can read pending invites by code"
ON public.invites
AS PERMISSIVE FOR SELECT
TO authenticated
USING (
  (status = 'pending' AND expires_at > now())
);
