-- Create a function to check if user is parent or admin
CREATE OR REPLACE FUNCTION public.is_parent_or_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'parent')
  )
$$;

-- Create a function to check if user is child
CREATE OR REPLACE FUNCTION public.is_child(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'child'
  )
$$;

-- Create payment_method_permissions table for granular access control
CREATE TABLE public.payment_method_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payment_method_type public.payment_method_type NOT NULL,
  payment_method_id UUID NOT NULL,
  can_view BOOLEAN DEFAULT true,
  can_transact BOOLEAN DEFAULT false,
  granted_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, payment_method_type, payment_method_id)
);

-- Enable RLS
ALTER TABLE public.payment_method_permissions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for payment_method_permissions
-- Parents/admins can view all permissions in their household
CREATE POLICY "Parents can view permissions in their household"
ON public.payment_method_permissions
FOR SELECT
USING (
  household_id = get_user_household_id(auth.uid()) 
  AND is_parent_or_admin(auth.uid())
);

-- Children can view their own permissions
CREATE POLICY "Children can view their own permissions"
ON public.payment_method_permissions
FOR SELECT
USING (
  user_id = auth.uid()
  AND household_id = get_user_household_id(auth.uid())
);

-- Only parents/admins can insert permissions
CREATE POLICY "Parents can insert permissions"
ON public.payment_method_permissions
FOR INSERT
WITH CHECK (
  household_id = get_user_household_id(auth.uid())
  AND is_parent_or_admin(auth.uid())
);

-- Only parents/admins can update permissions
CREATE POLICY "Parents can update permissions"
ON public.payment_method_permissions
FOR UPDATE
USING (
  household_id = get_user_household_id(auth.uid())
  AND is_parent_or_admin(auth.uid())
);

-- Only parents/admins can delete permissions
CREATE POLICY "Parents can delete permissions"
ON public.payment_method_permissions
FOR DELETE
USING (
  household_id = get_user_household_id(auth.uid())
  AND is_parent_or_admin(auth.uid())
);

-- Create function to check if user can view a payment method
CREATE OR REPLACE FUNCTION public.can_view_payment_method(
  _user_id uuid,
  _payment_method_type payment_method_type,
  _payment_method_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    -- Parents and admins can view everything in their household
    is_parent_or_admin(_user_id)
    OR
    -- Children need explicit permission
    EXISTS (
      SELECT 1
      FROM public.payment_method_permissions
      WHERE user_id = _user_id
        AND payment_method_type = _payment_method_type
        AND payment_method_id = _payment_method_id
        AND can_view = true
    )
$$;

-- Create function to check if user can transact on a payment method
CREATE OR REPLACE FUNCTION public.can_transact_payment_method(
  _user_id uuid,
  _payment_method_type payment_method_type,
  _payment_method_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    -- Parents and admins can transact on everything
    is_parent_or_admin(_user_id)
    OR
    -- Children need explicit permission
    EXISTS (
      SELECT 1
      FROM public.payment_method_permissions
      WHERE user_id = _user_id
        AND payment_method_type = _payment_method_type
        AND payment_method_id = _payment_method_id
        AND can_transact = true
    )
$$;

-- Add trigger for updated_at
CREATE TRIGGER update_payment_method_permissions_updated_at
BEFORE UPDATE ON public.payment_method_permissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Allow admins to update user roles in their household
CREATE POLICY "Admins can update roles in their household"
ON public.user_roles
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = user_roles.user_id
    AND p.household_id = get_user_household_id(auth.uid())
  )
  AND has_role(auth.uid(), 'admin')
);

-- Allow admins to delete roles in their household
CREATE POLICY "Admins can delete roles in their household"
ON public.user_roles
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = user_roles.user_id
    AND p.household_id = get_user_household_id(auth.uid())
  )
  AND has_role(auth.uid(), 'admin')
);

-- Allow admins to insert roles for users in their household
CREATE POLICY "Admins can insert roles for household members"
ON public.user_roles
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = user_roles.user_id
    AND p.household_id = get_user_household_id(auth.uid())
  )
  AND has_role(auth.uid(), 'admin')
);