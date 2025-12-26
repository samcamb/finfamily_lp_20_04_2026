-- Add installment fields to transactions table
ALTER TABLE public.transactions
ADD COLUMN IF NOT EXISTS installment_number integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS installment_total integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS installment_group_id uuid DEFAULT NULL;

-- Add is_paid status to transactions table
ALTER TABLE public.transactions
ADD COLUMN IF NOT EXISTS is_paid boolean DEFAULT true;

-- Add is_transfer flag to transactions table
ALTER TABLE public.transactions
ADD COLUMN IF NOT EXISTS is_transfer boolean DEFAULT false;

-- Add linked_transfer_id for linking transfer pairs
ALTER TABLE public.transactions
ADD COLUMN IF NOT EXISTS linked_transfer_id uuid DEFAULT NULL;

-- Create index for installment grouping
CREATE INDEX IF NOT EXISTS idx_transactions_installment_group ON public.transactions(installment_group_id) WHERE installment_group_id IS NOT NULL;

-- Create index for transfer linking
CREATE INDEX IF NOT EXISTS idx_transactions_linked_transfer ON public.transactions(linked_transfer_id) WHERE linked_transfer_id IS NOT NULL;

-- Create index for is_paid filtering
CREATE INDEX IF NOT EXISTS idx_transactions_is_paid ON public.transactions(is_paid) WHERE is_paid = false;