-- Function to recalculate invoice_date for all transactions of a card
CREATE OR REPLACE FUNCTION public.recalculate_card_invoices(_card_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.transactions
  SET invoice_date = public.calculate_invoice_date(payment_method_type, payment_method_id, date)
  WHERE payment_method_type = 'credit_card'
    AND payment_method_id = _card_id;
END $$;

-- Trigger function on credit_cards
CREATE OR REPLACE FUNCTION public.on_credit_card_days_change()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF (OLD.closing_day IS DISTINCT FROM NEW.closing_day)
     OR (OLD.due_day IS DISTINCT FROM NEW.due_day) THEN
    PERFORM public.recalculate_card_invoices(NEW.id);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_recalc_card_invoices ON public.credit_cards;
CREATE TRIGGER trg_recalc_card_invoices
AFTER UPDATE OF closing_day, due_day ON public.credit_cards
FOR EACH ROW EXECUTE FUNCTION public.on_credit_card_days_change();