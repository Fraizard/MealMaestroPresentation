-- Migration: Implement Roadmap Features (Feb 2026)
-- Description: Adds fields for Macros, Shopping History, Recipe Video, and Household Roles.

-- 1. UserProfile: Explicit Macro Targets (as requested in Roadmap)
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS target_protein_g INT NULL,
ADD COLUMN IF NOT EXISTS target_carbs_g INT NULL,
ADD COLUMN IF NOT EXISTS target_fat_g INT NULL;

-- 2. ShoppingList: Link to Planning & Weeks
ALTER TABLE shopping_lists 
ADD COLUMN IF NOT EXISTS plan_id CHAR(36) NULL,
ADD COLUMN IF NOT EXISTS week_reference VARCHAR(20) NULL COMMENT 'Format YYYY-Wxx';

-- 3. Recipes: Video URL
ALTER TABLE recipes 
ADD COLUMN IF NOT EXISTS video_url VARCHAR(255) NULL;

-- 4. HouseholdMember: Recipe Sharing & Child Role
ALTER TABLE household_members 
ADD COLUMN IF NOT EXISTS share_all_recipes BOOLEAN DEFAULT FALSE;

-- Update ENUM for role to include 'child'
-- Note: MODIFY COLUMN syntax for MariaDB/MySQL
ALTER TABLE household_members 
MODIFY COLUMN role ENUM('admin', 'member', 'child') DEFAULT 'member';
