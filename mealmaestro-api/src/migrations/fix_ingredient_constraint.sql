-- Migration: Remove UNIQUE constraint on Ingredient Name
-- Description: Allows multiple ingredients to have the same name (e.g. same product different sizes)
-- Date: 2026-02-03

-- Note: Constraint name might vary. We try to drop the index usually named 'name'.
DROP INDEX name ON ingredients;
