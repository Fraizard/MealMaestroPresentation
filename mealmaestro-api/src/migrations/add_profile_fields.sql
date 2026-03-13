-- Migration: Add enhanced profile fields to user_profiles table
-- Date: 2026-01-31
-- Description: Adds fields for intelligent meal planning personalization

-- Gender ENUM
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS gender ENUM('male', 'female', 'other') NULL;

-- Preferred/Disliked foods
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS preferred_foods JSON DEFAULT '[]';

ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS disliked_foods JSON DEFAULT '[]';

-- Cuisine preferences
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS cuisine_preferences JSON DEFAULT '[]';

-- Flavor profile
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS flavor_profile JSON DEFAULT '{"sweet": 3, "salty": 3, "spicy": 3, "sour": 3}';

-- Cooking skill ENUM
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS cooking_skill ENUM('beginner', 'intermediate', 'advanced') DEFAULT 'intermediate';

-- Max cooking time
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS max_cooking_time INT DEFAULT 60;

-- Macro targets
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS macro_targets JSON NULL;

-- Weekly budget
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS weekly_budget DECIMAL(8,2) NULL;

-- Meals per day configuration
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS meals_per_day JSON DEFAULT '{"breakfast": true, "lunch": true, "dinner": true, "snack": false}';

-- Repetition preference
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS allow_repetitions BOOLEAN DEFAULT TRUE;

-- Prefer favorites
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS prefer_favorites BOOLEAN DEFAULT TRUE;

-- Notes for AI
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS notes TEXT NULL;
