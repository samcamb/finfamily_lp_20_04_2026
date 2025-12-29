-- Fase 1: Adicionar campos para vincular transações a recorrências e controle por ano

-- 1.1 Adicionar recurring_transaction_id na tabela transactions
ALTER TABLE public.transactions 
ADD COLUMN IF NOT EXISTS recurring_transaction_id UUID REFERENCES public.recurring_transactions(id) ON DELETE SET NULL;

-- Criar índice para melhor performance nas consultas
CREATE INDEX IF NOT EXISTS idx_transactions_recurring_id ON public.transactions(recurring_transaction_id);

-- 1.2 Adicionar campo year na tabela recurring_transactions
ALTER TABLE public.recurring_transactions 
ADD COLUMN IF NOT EXISTS year INTEGER DEFAULT EXTRACT(YEAR FROM CURRENT_DATE);

-- Criar índice para year
CREATE INDEX IF NOT EXISTS idx_recurring_transactions_year ON public.recurring_transactions(year);

-- 1.3 Criar tabela goal_fund_sources para vincular metas a contas
CREATE TABLE IF NOT EXISTS public.goal_fund_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.financial_goals(id) ON DELETE CASCADE,
  payment_method_type public.payment_method_type NOT NULL,
  payment_method_id UUID NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  household_id UUID NOT NULL REFERENCES public.households(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.goal_fund_sources ENABLE ROW LEVEL SECURITY;

-- RLS Policies para goal_fund_sources
CREATE POLICY "Users can view goal sources in their household" 
ON public.goal_fund_sources 
FOR SELECT 
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert goal sources in their household" 
ON public.goal_fund_sources 
FOR INSERT 
WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update goal sources in their household" 
ON public.goal_fund_sources 
FOR UPDATE 
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete goal sources in their household" 
ON public.goal_fund_sources 
FOR DELETE 
USING (household_id = get_user_household_id(auth.uid()));

-- Trigger para atualizar updated_at
CREATE TRIGGER update_goal_fund_sources_updated_at
BEFORE UPDATE ON public.goal_fund_sources
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();