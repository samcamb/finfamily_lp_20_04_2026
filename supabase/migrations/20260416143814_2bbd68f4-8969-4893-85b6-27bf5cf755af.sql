
ALTER TABLE public.categories ADD COLUMN parent_category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL;
ALTER TABLE public.categories ADD COLUMN budget_group text;
