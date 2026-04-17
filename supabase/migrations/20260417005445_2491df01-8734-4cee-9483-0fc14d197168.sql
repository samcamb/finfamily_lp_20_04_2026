CREATE TABLE public.credit_card_invoice_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  card_id UUID NOT NULL,
  invoice_month DATE NOT NULL,
  amount_paid NUMERIC NOT NULL DEFAULT 0,
  paid_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  source_payment_method_id UUID NOT NULL,
  source_payment_method_type public.payment_method_type NOT NULL,
  transaction_id UUID,
  household_id UUID NOT NULL,
  created_by_profile_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_ccip_card_month ON public.credit_card_invoice_payments(card_id, invoice_month);
CREATE INDEX idx_ccip_household ON public.credit_card_invoice_payments(household_id);

ALTER TABLE public.credit_card_invoice_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view invoice payments in their household"
ON public.credit_card_invoice_payments FOR SELECT
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert invoice payments in their household"
ON public.credit_card_invoice_payments FOR INSERT
WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can update invoice payments in their household"
ON public.credit_card_invoice_payments FOR UPDATE
USING (household_id = get_user_household_id(auth.uid()));

CREATE POLICY "Users can delete invoice payments in their household"
ON public.credit_card_invoice_payments FOR DELETE
USING (household_id = get_user_household_id(auth.uid()));

CREATE TRIGGER update_ccip_updated_at
BEFORE UPDATE ON public.credit_card_invoice_payments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();