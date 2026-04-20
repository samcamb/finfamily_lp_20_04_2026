-- 1) Função de identificação de super-admin
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = _user_id
      AND lower(email) IN ('samucambui@gmail.com', 'mylla@myllamagalhaes.com.br')
  )
$$;

-- 2) Coluna acted_by_admin_id em todas as tabelas auditáveis
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.recurring_transactions ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.financial_goals ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.credit_card_invoice_payments ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.bank_accounts ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.credit_cards ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.wallets ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.category_budgets ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.invites ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.payment_method_permissions ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);
ALTER TABLE public.goal_fund_sources ADD COLUMN IF NOT EXISTS acted_by_admin_id uuid REFERENCES auth.users(id);

-- 3) Policies de acesso total para super-admins em todas as tabelas relevantes
-- transactions
CREATE POLICY "Super admins full access" ON public.transactions
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- recurring_transactions
CREATE POLICY "Super admins full access" ON public.recurring_transactions
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- financial_goals
CREATE POLICY "Super admins full access" ON public.financial_goals
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- credit_card_invoice_payments
CREATE POLICY "Super admins full access" ON public.credit_card_invoice_payments
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- bank_accounts
CREATE POLICY "Super admins full access" ON public.bank_accounts
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- credit_cards
CREATE POLICY "Super admins full access" ON public.credit_cards
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- wallets
CREATE POLICY "Super admins full access" ON public.wallets
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- categories
CREATE POLICY "Super admins full access" ON public.categories
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- category_budgets
CREATE POLICY "Super admins full access" ON public.category_budgets
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- invites
CREATE POLICY "Super admins full access" ON public.invites
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- payment_method_permissions
CREATE POLICY "Super admins full access" ON public.payment_method_permissions
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- goal_fund_sources
CREATE POLICY "Super admins full access" ON public.goal_fund_sources
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- households (sem DELETE — tabela não permite delete)
CREATE POLICY "Super admins can view all households" ON public.households
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins can update any household" ON public.households
  FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- profiles (sem DELETE)
CREATE POLICY "Super admins can view all profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Super admins can update any profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- user_roles
CREATE POLICY "Super admins full access" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- 4) Garantir papel admin para os dois super-admins
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users
WHERE lower(email) IN ('samucambui@gmail.com', 'mylla@myllamagalhaes.com.br')
ON CONFLICT DO NOTHING;