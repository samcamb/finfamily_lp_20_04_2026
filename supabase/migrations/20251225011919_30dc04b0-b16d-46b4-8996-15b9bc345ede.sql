-- Add created_by column to track who created the household
ALTER TABLE public.households ADD COLUMN created_by UUID REFERENCES auth.users(id);

-- Drop existing SELECT policy
DROP POLICY IF EXISTS "Users can view their household" ON public.households;

-- Create new SELECT policy that allows viewing if user belongs to household OR created it
CREATE POLICY "Users can view their household"
ON public.households
FOR SELECT
TO authenticated
USING (
  id = public.get_user_household_id(auth.uid()) 
  OR 
  created_by = auth.uid()
);

-- Drop existing INSERT policy
DROP POLICY IF EXISTS "Authenticated users can create households" ON public.households;

-- Create new INSERT policy requiring created_by to be the current user
CREATE POLICY "Authenticated users can create households"
ON public.households
FOR INSERT
TO authenticated
WITH CHECK (created_by = auth.uid());