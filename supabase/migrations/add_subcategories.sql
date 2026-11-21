-- Migration: Add product_subcategories table for category hierarchy
-- Run this in the Supabase SQL Editor.

create table if not exists public.product_subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.product_categories(id) on delete cascade,
  slug text not null,
  name text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, slug),
  unique (category_id, name)
);

-- Index for fast lookups
create index if not exists idx_product_subcategories_category_id on public.product_subcategories(category_id);
