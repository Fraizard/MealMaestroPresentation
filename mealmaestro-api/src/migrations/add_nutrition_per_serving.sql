-- Migration: Add nutrition_per_serving to recipes table
-- Date: 2026-02-12
-- Description: Adds JSON column for storing calculated nutrition data per serving

ALTER TABLE recipes
ADD COLUMN IF NOT EXISTS nutrition_per_serving JSON NULL COMMENT '{ calories, protein_g, carbs_g, fat_g }';
