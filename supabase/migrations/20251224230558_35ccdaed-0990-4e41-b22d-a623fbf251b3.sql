-- =============================================
-- FinFamily AI - Database Schema
-- =============================================

-- 1. Create enum for roles
CREATE TYPE public.app_role AS ENUM ('admin', 'member');

-- 2. Create enum for category types
CREATE TYPE public.category_type AS ENUM ('income', 'expense');

-- 3. Create enum for plan tiers
CREATE TYPE public.plan_tier AS ENUM ('free', 'pro');

-- =============================================
-- HOUSEHOLDS TABLE
-- =============================================
CREATE TABLE public.households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  plan_tier plan_tier NOT NULL DEFAULT 'free',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;

-- =============================================
-- PROFILES TABLE (linked to auth.users)
-- =============================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name TEXT,
  avatar_url TEXT,
  telegram_chat_id TEXT,
  household_id UUID REFERENCES public.households(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- =============================================
-- USER ROLES TABLE (separate for security)
-- =============================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- =============================================
-- CATEGORIES TABLE
-- =============================================
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  icon TEXT DEFAULT 'tag',
  type category_type NOT NULL,
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- =============================================
-- TRANSACTIONS TABLE
-- =============================================
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount DECIMAL(12, 2) NOT NULL,
  description TEXT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  created_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  receipt_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- =============================================
-- SECURITY DEFINER FUNCTION (to avoid RLS recursion)
-- =============================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Function to get user's household_id
CREATE OR REPLACE FUNCTION public.get_user_household_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT household_id
  FROM public.profiles
  WHERE id = _user_id
$$;

-- =============================================
-- RLS POLICIES
-- =============================================

-- Households: Users can view/edit their own household
CREATE POLICY "Users can view their household"
ON public.households FOR SELECT
TO authenticated
USING (id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Admins can update their household"
ON public.households FOR UPDATE
TO authenticated
USING (id = public.get_user_household_id(auth.uid()) AND public.has_role(auth.uid(), 'admin'));

-- Profiles: Users can view profiles in their household
CREATE POLICY "Users can view profiles in their household"
ON public.profiles FOR SELECT
TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()) OR id = auth.uid());

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = auth.uid());

CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (id = auth.uid());

-- User Roles: Users can view their own roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Categories: Users can CRUD categories in their household
CREATE POLICY "Users can view categories in their household"
ON public.categories FOR SELECT
TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert categories in their household"
ON public.categories FOR INSERT
TO authenticated
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can update categories in their household"
ON public.categories FOR UPDATE
TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete categories in their household"
ON public.categories FOR DELETE
TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

-- Transactions: Users can CRUD transactions in their household
CREATE POLICY "Users can view transactions in their household"
ON public.transactions FOR SELECT
TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert transactions in their household"
ON public.transactions FOR INSERT
TO authenticated
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can update transactions in their household"
ON public.transactions FOR UPDATE
TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete transactions in their household"
ON public.transactions FOR DELETE
TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

-- =============================================
-- TRIGGER: Auto-create profile on signup
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, first_name)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'first_name');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================
-- TRIGGER: Update updated_at timestamp
-- =============================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_households_updated_at
  BEFORE UPDATE ON public.households
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();