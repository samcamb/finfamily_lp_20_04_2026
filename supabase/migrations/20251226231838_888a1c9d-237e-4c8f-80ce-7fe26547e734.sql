-- Add new roles to the app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'parent';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'child';