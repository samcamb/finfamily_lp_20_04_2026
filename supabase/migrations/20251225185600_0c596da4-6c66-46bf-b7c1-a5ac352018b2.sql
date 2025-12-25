-- Create financial_goals table
CREATE TABLE public.financial_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  target_amount DECIMAL NOT NULL,
  current_amount DECIMAL DEFAULT 0,
  deadline DATE,
  color TEXT DEFAULT '#8B5CF6',
  icon TEXT DEFAULT '🎯',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  household_id UUID NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS for financial_goals
ALTER TABLE public.financial_goals ENABLE ROW LEVEL SECURITY;

-- RLS Policies for financial_goals
CREATE POLICY "Users can view goals in their household"
  ON public.financial_goals FOR SELECT
  USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert goals in their household"
  ON public.financial_goals FOR INSERT
  WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update goals in their household"
  ON public.financial_goals FOR UPDATE
  USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete goals in their household"
  ON public.financial_goals FOR DELETE
  USING (household_id = get_user_household_id(auth.uid()));

-- Trigger for updated_at on financial_goals
CREATE TRIGGER update_financial_goals_updated_at
  BEFORE UPDATE ON public.financial_goals
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create recurring_transactions table
CREATE TABLE public.recurring_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  amount DECIMAL NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  frequency TEXT NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('monthly', 'weekly', 'yearly')),
  day_of_month INTEGER DEFAULT 1 CHECK (day_of_month >= 1 AND day_of_month <= 31),
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT true,
  household_id UUID NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS for recurring_transactions
ALTER TABLE public.recurring_transactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for recurring_transactions
CREATE POLICY "Users can view recurring transactions in their household"
  ON public.recurring_transactions FOR SELECT
  USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert recurring transactions in their household"
  ON public.recurring_transactions FOR INSERT
  WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update recurring transactions in their household"
  ON public.recurring_transactions FOR UPDATE
  USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete recurring transactions in their household"
  ON public.recurring_transactions FOR DELETE
  USING (household_id = get_user_household_id(auth.uid()));

-- Trigger for updated_at on recurring_transactions
CREATE TRIGGER update_recurring_transactions_updated_at
  BEFORE UPDATE ON public.recurring_transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();