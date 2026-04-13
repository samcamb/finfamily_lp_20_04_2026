
-- Add balance_date to bank_accounts
ALTER TABLE public.bank_accounts ADD COLUMN balance_date date;

-- Create category_budgets table
CREATE TABLE public.category_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  household_id uuid NOT NULL,
  monthly_limit numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(category_id)
);

ALTER TABLE public.category_budgets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view budgets in their household"
ON public.category_budgets FOR SELECT
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert budgets in their household"
ON public.category_budgets FOR INSERT
WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update budgets in their household"
ON public.category_budgets FOR UPDATE
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete budgets in their household"
ON public.category_budgets FOR DELETE
USING (household_id = get_user_household_id(auth.uid()));

CREATE TRIGGER update_category_budgets_updated_at
BEFORE UPDATE ON public.category_budgets
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
