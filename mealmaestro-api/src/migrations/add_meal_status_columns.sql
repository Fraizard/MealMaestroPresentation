-- Migration: Add status and consumed_at columns to meal_plan_items table
-- Run this on the production database (SQLite)

-- For SQLite, we need to check if columns exist before adding
-- SQLite doesn't support IF NOT EXISTS for ALTER TABLE ADD COLUMN,
-- so we'll just try to add them (will fail silently if they exist)

-- Add status column with default 'planned'
ALTER TABLE meal_plan_items ADD COLUMN status TEXT DEFAULT 'planned';

-- Add consumed_at column
ALTER TABLE meal_plan_items ADD COLUMN consumed_at DATETIME;

-- Note: If you get "duplicate column" errors, the columns already exist and you can ignore the error.
