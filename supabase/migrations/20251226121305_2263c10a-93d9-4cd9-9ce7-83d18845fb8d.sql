-- Add payment method columns to recurring_transactions
ALTER TABLE recurring_transactions 
ADD COLUMN payment_method_type payment_method_type NULL,
ADD COLUMN payment_method_id uuid NULL;