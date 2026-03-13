-- Migration: Remove redundant macro_targets JSON column
-- Date: 2026-02-14
-- Description: macro_targets JSON is replaced by individual columns target_protein_g, target_carbs_g, target_fat_g, target_fiber_g

-- 1. Migrate any data from JSON to columns (if columns are NULL but JSON has values)
UPDATE user_profiles
SET target_protein_g = COALESCE(target_protein_g, JSON_EXTRACT(macro_targets, '$.protein_g')),
    target_carbs_g   = COALESCE(target_carbs_g,   JSON_EXTRACT(macro_targets, '$.carbs_g')),
    target_fat_g     = COALESCE(target_fat_g,      JSON_EXTRACT(macro_targets, '$.fat_g'))
WHERE macro_targets IS NOT NULL;

-- 2. Add target_fiber_g column (was only in JSON before)
ALTER TABLE user_profiles
ADD COLUMN IF NOT EXISTS target_fiber_g INT NULL COMMENT 'Objectif Fibres (g)';

-- 3. Migrate fiber_g from JSON
UPDATE user_profiles
SET target_fiber_g = JSON_EXTRACT(macro_targets, '$.fiber_g')
WHERE macro_targets IS NOT NULL AND target_fiber_g IS NULL;

-- 4. Drop the redundant JSON column
ALTER TABLE user_profiles
DROP COLUMN IF EXISTS macro_targets;
