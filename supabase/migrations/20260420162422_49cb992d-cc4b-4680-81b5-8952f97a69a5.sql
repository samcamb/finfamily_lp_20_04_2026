CREATE OR REPLACE FUNCTION public.calculate_invoice_date(
  _payment_method_type payment_method_type,
  _payment_method_id uuid,
  _date date
) RETURNS date
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_closing int;
  v_due int;
  v_closing_month date;
  v_due_month date;
BEGIN
  IF _payment_method_type IS DISTINCT FROM 'credit_card' OR _payment_method_id IS NULL THEN
    RETURN _date;
  END IF;

  SELECT closing_day, due_day INTO v_closing, v_due
  FROM public.credit_cards
  WHERE id = _payment_method_id;

  IF v_closing IS NULL OR v_due IS NULL THEN
    RETURN _date;
  END IF;

  -- Compra <= dia de fechamento → entra na fatura que fecha esse mês
  -- Compra >  dia de fechamento → entra na fatura que fecha mês seguinte
  IF EXTRACT(DAY FROM _date)::int <= v_closing THEN
    v_closing_month := date_trunc('month', _date);
  ELSE
    v_closing_month := date_trunc('month', _date) + INTERVAL '1 month';
  END IF;

  -- Se o dia de vencimento for anterior ao dia de fechamento,
  -- o vencimento cai no mês seguinte ao fechamento
  IF v_due < v_closing THEN
    v_due_month := v_closing_month + INTERVAL '1 month';
  ELSE
    v_due_month := v_closing_month;
  END IF;

  RETURN (v_due_month + ((v_due - 1) || ' days')::interval)::date;
END
$function$;

-- Recalcula invoice_date de todas as transações de cartão existentes
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM public.credit_cards LOOP
    PERFORM public.recalculate_card_invoices(r.id);
  END LOOP;
END $$;