-- 1. Add invoice_date column
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS invoice_date date;

-- 2. Function to calculate invoice_date
CREATE OR REPLACE FUNCTION public.calculate_invoice_date(_payment_method_type payment_method_type, _payment_method_id uuid, _date date)
RETURNS date LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_closing int; v_due int; v_invoice_month date;
BEGIN
  IF _payment_method_type IS DISTINCT FROM 'credit_card' OR _payment_method_id IS NULL THEN
    RETURN _date;
  END IF;
  SELECT closing_day, due_day INTO v_closing, v_due FROM public.credit_cards WHERE id = _payment_method_id;
  IF v_closing IS NULL OR v_due IS NULL THEN RETURN _date; END IF;

  IF EXTRACT(DAY FROM _date)::int >= v_closing THEN
    v_invoice_month := date_trunc('month', _date) + INTERVAL '1 month';
  ELSE
    v_invoice_month := date_trunc('month', _date);
  END IF;
  RETURN (v_invoice_month + ((v_due - 1) || ' days')::interval)::date;
END $$;

-- 3. Trigger to maintain invoice_date
CREATE OR REPLACE FUNCTION public.set_invoice_date() RETURNS trigger LANGUAGE plpgsql 
SET search_path=public AS $$
BEGIN
  NEW.invoice_date := public.calculate_invoice_date(NEW.payment_method_type, NEW.payment_method_id, NEW.date);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_set_invoice_date ON public.transactions;
CREATE TRIGGER trg_set_invoice_date 
BEFORE INSERT OR UPDATE OF date, payment_method_type, payment_method_id
ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.set_invoice_date();

-- 4. Backfill
UPDATE public.transactions 
SET invoice_date = public.calculate_invoice_date(payment_method_type, payment_method_id, date)
WHERE invoice_date IS NULL;

-- 5. Index
CREATE INDEX IF NOT EXISTS idx_transactions_invoice_date ON public.transactions(household_id, invoice_date);