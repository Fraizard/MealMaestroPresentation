-- Migration: Add copy tracking fields to recipes table
-- Description: Adds copy_count and copied_from_id fields for recipe copy functionality
-- Date: 2025-01-25

-- Add copy_count column (number of times this recipe has been copied)
ALTER TABLE recipes 
ADD COLUMN IF NOT EXISTS copy_count INT DEFAULT 0;

-- Add copied_from_id column (reference to original recipe if this is a copy)
ALTER TABLE recipes 
ADD COLUMN IF NOT EXISTS copied_from_id CHAR(36) NULL;

-- Add index for better performance when querying copies
CREATE INDEX IF NOT EXISTS idx_recipes_copied_from ON recipes(copied_from_id);

-- Optional: Add foreign key constraint (commented out in case original gets deleted)
-- ALTER TABLE recipes
-- ADD CONSTRAINT fk_recipes_copied_from
-- FOREIGN KEY (copied_from_id) REFERENCES recipes(id) ON DELETE SET NULL;
