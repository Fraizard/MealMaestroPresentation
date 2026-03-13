-- ============================================
-- MealMaestro - Script de création de la BDD
-- Version: 1.0
-- Date: 31/12/2024
-- Compatible: MariaDB 10.x+
-- ============================================

-- Créer la base de données (si pas déjà fait via phpMyAdmin)
-- CREATE DATABASE IF NOT EXISTS mealmaestro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE mealmaestro;

-- ============================================
-- SUPPRESSION DES TABLES (pour réinitialisation)
-- ============================================
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS shopping_items;
DROP TABLE IF EXISTS shopping_lists;
DROP TABLE IF EXISTS store_sections;
DROP TABLE IF EXISTS stores;
DROP TABLE IF EXISTS meal_plan_items;
DROP TABLE IF EXISTS meal_plans;
DROP TABLE IF EXISTS stock_items;
DROP TABLE IF EXISTS favorites;
DROP TABLE IF EXISTS shared_recipes;
DROP TABLE IF EXISTS recipe_steps;
DROP TABLE IF EXISTS recipe_ingredients;
DROP TABLE IF EXISTS recipes;
DROP TABLE IF EXISTS ingredients;
DROP TABLE IF EXISTS household_members;
DROP TABLE IF EXISTS households;
DROP TABLE IF EXISTS user_profiles;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================
-- TABLE: users
-- Utilisateurs authentifiés via Google
-- ============================================
CREATE TABLE users (
    id CHAR(36) PRIMARY KEY,
    google_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_users_google_id (google_id),
    INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: user_profiles
-- Profils nutritionnels des utilisateurs
-- ============================================
CREATE TABLE user_profiles (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    activity_level ENUM('sedentary', 'moderate', 'active', 'athlete') DEFAULT 'moderate',
    weight_kg DECIMAL(5,2),
    height_cm DECIMAL(5,2),
    birth_date DATE,
    goal ENUM('maintain', 'lose', 'gain') DEFAULT 'maintain',
    dietary_restrictions JSON,
    allergies JSON,
    training_plan JSON,
    daily_calories_target INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_profiles_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: households
-- Foyers (groupes d'utilisateurs)
-- ============================================
CREATE TABLE households (
    id CHAR(36) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    invite_code VARCHAR(10) UNIQUE NOT NULL,
    created_by CHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_households_invite_code (invite_code),
    INDEX idx_households_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: household_members
-- Liaison utilisateurs <-> foyers
-- ============================================
CREATE TABLE household_members (
    id CHAR(36) PRIMARY KEY,
    household_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    role ENUM('admin', 'member') DEFAULT 'member',
    is_active_household BOOLEAN DEFAULT FALSE,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_household_user (household_id, user_id),
    INDEX idx_household_members_user_id (user_id),
    INDEX idx_household_members_household_id (household_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: ingredients
-- Référentiel des ingrédients
-- ============================================
CREATE TABLE ingredients (
    id CHAR(36) PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    category ENUM('vegetable', 'fruit', 'meat', 'fish', 'dairy', 'grain', 'spice', 'condiment', 'beverage', 'other') DEFAULT 'other',
    default_unit VARCHAR(20) DEFAULT 'g',
    nutrition_per_100g JSON,
    barcode VARCHAR(50),
    image_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_ingredients_name (name),
    INDEX idx_ingredients_category (category),
    INDEX idx_ingredients_barcode (barcode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: recipes
-- Recettes
-- ============================================
CREATE TABLE recipes (
    id CHAR(36) PRIMARY KEY,
    author_id CHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    image_url VARCHAR(500),
    video_url VARCHAR(255) NULL COMMENT 'Lien vers vidéo (TikTok/Insta/Youtube)',
    category ENUM('plat', 'entree', 'dessert', 'breakfast', 'drink', 'snack') DEFAULT 'plat',
    cuisine_type VARCHAR(100),
    difficulty ENUM('easy', 'medium', 'hard') DEFAULT 'medium',
    prep_time_min INT DEFAULT 0,
    cook_time_min INT DEFAULT 0,
    servings INT DEFAULT 4,
    nutrition_per_serving JSON,
    source_type ENUM('manual', 'ai_image', 'ai_video', 'import', 'external') DEFAULT 'manual',
    source_url VARCHAR(500),
    source_name VARCHAR(255) NULL COMMENT 'Nom de l auteur original, figé au moment de la copie',
    is_public BOOLEAN DEFAULT FALSE,
    copy_count INT NOT NULL DEFAULT 0 COMMENT 'Nombre de fois que cette recette a été copiée',
    copied_from_id CHAR(36) NULL COMMENT 'ID de la recette originale si copie',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_recipes_author_id (author_id),
    INDEX idx_recipes_category (category),
    INDEX idx_recipes_is_public (is_public),
    FULLTEXT INDEX ft_recipes_title_desc (title, description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: recipe_ingredients
-- Ingrédients d'une recette
-- ============================================
CREATE TABLE recipe_ingredients (
    id CHAR(36) PRIMARY KEY,
    recipe_id CHAR(36) NOT NULL,
    ingredient_id CHAR(36) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    unit VARCHAR(30) NOT NULL,
    is_optional BOOLEAN DEFAULT FALSE,
    notes VARCHAR(255),
    display_order INT DEFAULT 0,
    
    FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
    FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT,
    INDEX idx_recipe_ingredients_recipe_id (recipe_id),
    INDEX idx_recipe_ingredients_ingredient_id (ingredient_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: recipe_steps
-- Étapes d'une recette
-- ============================================
CREATE TABLE recipe_steps (
    id CHAR(36) PRIMARY KEY,
    recipe_id CHAR(36) NOT NULL,
    step_number INT NOT NULL,
    instruction TEXT NOT NULL,
    image_url VARCHAR(500),
    duration_min INT,
    
    FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
    INDEX idx_recipe_steps_recipe_id (recipe_id),
    UNIQUE KEY uk_recipe_step_number (recipe_id, step_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: shared_recipes
-- Recettes partagées dans un foyer
-- ============================================
CREATE TABLE shared_recipes (
    id CHAR(36) PRIMARY KEY,
    recipe_id CHAR(36) NOT NULL,
    household_id CHAR(36) NOT NULL,
    shared_by CHAR(36) NOT NULL,
    shared_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_by) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_shared_recipe_household (recipe_id, household_id),
    INDEX idx_shared_recipes_household_id (household_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: favorites
-- Recettes favorites des utilisateurs
-- ============================================
CREATE TABLE favorites (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    recipe_id CHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_recipe_favorite (user_id, recipe_id),
    INDEX idx_favorites_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: stock_items
-- Inventaire des aliments d'un foyer
-- ============================================
CREATE TABLE stock_items (
    id CHAR(36) PRIMARY KEY,
    household_id CHAR(36) NOT NULL,
    ingredient_id CHAR(36) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL DEFAULT 0,
    unit VARCHAR(30) NOT NULL,
    expiry_date DATE,
    location ENUM('fridge', 'freezer', 'pantry', 'other') DEFAULT 'pantry',
    added_by CHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT,
    FOREIGN KEY (added_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_stock_items_household_id (household_id),
    INDEX idx_stock_items_expiry_date (expiry_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: meal_plans
-- Planning de repas
-- ============================================
CREATE TABLE meal_plans (
    id CHAR(36) PRIMARY KEY,
    household_id CHAR(36) NOT NULL,
    name VARCHAR(255),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status ENUM('draft', 'active', 'completed') DEFAULT 'draft',
    created_by CHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_meal_plans_household_id (household_id),
    INDEX idx_meal_plans_dates (start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: meal_plan_items
-- Repas planifiés
-- ============================================
CREATE TABLE meal_plan_items (
    id CHAR(36) PRIMARY KEY,
    plan_id CHAR(36) NOT NULL,
    recipe_id CHAR(36) NOT NULL,
    planned_date DATE NOT NULL,
    meal_type ENUM('breakfast', 'lunch', 'dinner', 'snack') NOT NULL,
    servings INT DEFAULT 1,
    portions_per_member JSON,
    notes VARCHAR(500),
    is_prepared BOOLEAN DEFAULT FALSE,
    
    FOREIGN KEY (plan_id) REFERENCES meal_plans(id) ON DELETE CASCADE,
    FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE RESTRICT,
    INDEX idx_meal_plan_items_plan_id (plan_id),
    INDEX idx_meal_plan_items_planned_date (planned_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: stores
-- Magasins préférés des foyers
-- ============================================
CREATE TABLE stores (
    id CHAR(36) PRIMARY KEY,
    household_id CHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    address VARCHAR(500),
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    INDEX idx_stores_household_id (household_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: store_sections
-- Rayons d'un magasin (pour organisation liste)
-- ============================================
CREATE TABLE store_sections (
    id CHAR(36) PRIMARY KEY,
    store_id CHAR(36) NOT NULL,
    name VARCHAR(100) NOT NULL,
    display_order INT DEFAULT 0,
    
    FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE,
    INDEX idx_store_sections_store_id (store_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: shopping_lists
-- Listes de courses
-- ============================================
CREATE TABLE shopping_lists (
    id CHAR(36) PRIMARY KEY,
    household_id CHAR(36) NOT NULL,
    store_id CHAR(36),
    name VARCHAR(255) NOT NULL,
    status ENUM('draft', 'active', 'completed') DEFAULT 'draft',
    planned_date DATE,
    total_estimated DECIMAL(10,2) DEFAULT 0,
    total_actual DECIMAL(10,2) DEFAULT 0,
    created_by CHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_shopping_lists_household_id (household_id),
    INDEX idx_shopping_lists_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: shopping_items
-- Articles d'une liste de courses
-- ============================================
CREATE TABLE shopping_items (
    id CHAR(36) PRIMARY KEY,
    list_id CHAR(36) NOT NULL,
    ingredient_id CHAR(36),
    custom_name VARCHAR(255),
    quantity DECIMAL(10,2) NOT NULL DEFAULT 1,
    unit VARCHAR(30),
    is_checked BOOLEAN DEFAULT FALSE,
    checked_at TIMESTAMP NULL,
    assigned_to CHAR(36),
    estimated_price DECIMAL(10,2),
    actual_price DECIMAL(10,2),
    purchased_by CHAR(36),
    section_id CHAR(36),
    notes VARCHAR(255),
    
    FOREIGN KEY (list_id) REFERENCES shopping_lists(id) ON DELETE CASCADE,
    FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (purchased_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (section_id) REFERENCES store_sections(id) ON DELETE SET NULL,
    INDEX idx_shopping_items_list_id (list_id),
    INDEX idx_shopping_items_is_checked (is_checked)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: expense_records (Bonus - Répartition dépenses)
-- Historique des dépenses pour le partage équitable
-- ============================================
CREATE TABLE expense_records (
    id CHAR(36) PRIMARY KEY,
    household_id CHAR(36) NOT NULL,
    shopping_list_id CHAR(36),
    paid_by CHAR(36) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    description VARCHAR(255),
    expense_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (shopping_list_id) REFERENCES shopping_lists(id) ON DELETE SET NULL,
    FOREIGN KEY (paid_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_expense_records_household_id (household_id),
    INDEX idx_expense_records_paid_by (paid_by),
    INDEX idx_expense_records_date (expense_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLE: expense_shares (Bonus - Répartition dépenses)
-- Part de chaque membre dans les dépenses
-- ============================================
CREATE TABLE expense_shares (
    id CHAR(36) PRIMARY KEY,
    expense_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    share_amount DECIMAL(10,2) NOT NULL,
    is_settled BOOLEAN DEFAULT FALSE,
    settled_at TIMESTAMP NULL,
    
    FOREIGN KEY (expense_id) REFERENCES expense_records(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_expense_shares_expense_id (expense_id),
    INDEX idx_expense_shares_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- DONNÉES INITIALES - Ingrédients de base
-- ============================================
INSERT INTO ingredients (id, name, category, default_unit) VALUES
-- Légumes
(UUID(), 'Tomate', 'vegetable', 'pièce'),
(UUID(), 'Oignon', 'vegetable', 'pièce'),
(UUID(), 'Ail', 'vegetable', 'gousse'),
(UUID(), 'Carotte', 'vegetable', 'pièce'),
(UUID(), 'Pomme de terre', 'vegetable', 'g'),
(UUID(), 'Courgette', 'vegetable', 'pièce'),
(UUID(), 'Poivron', 'vegetable', 'pièce'),
(UUID(), 'Salade', 'vegetable', 'pièce'),
(UUID(), 'Concombre', 'vegetable', 'pièce'),
(UUID(), 'Champignon', 'vegetable', 'g'),
(UUID(), 'Épinard', 'vegetable', 'g'),
(UUID(), 'Brocoli', 'vegetable', 'pièce'),

-- Fruits
(UUID(), 'Pomme', 'fruit', 'pièce'),
(UUID(), 'Banane', 'fruit', 'pièce'),
(UUID(), 'Orange', 'fruit', 'pièce'),
(UUID(), 'Citron', 'fruit', 'pièce'),
(UUID(), 'Fraise', 'fruit', 'g'),
(UUID(), 'Avocat', 'fruit', 'pièce'),

-- Viandes
(UUID(), 'Poulet', 'meat', 'g'),
(UUID(), 'Boeuf', 'meat', 'g'),
(UUID(), 'Porc', 'meat', 'g'),
(UUID(), 'Agneau', 'meat', 'g'),
(UUID(), 'Dinde', 'meat', 'g'),
(UUID(), 'Lardons', 'meat', 'g'),
(UUID(), 'Jambon', 'meat', 'tranche'),

-- Poissons
(UUID(), 'Saumon', 'fish', 'g'),
(UUID(), 'Thon', 'fish', 'g'),
(UUID(), 'Cabillaud', 'fish', 'g'),
(UUID(), 'Crevette', 'fish', 'g'),

-- Produits laitiers
(UUID(), 'Lait', 'dairy', 'ml'),
(UUID(), 'Beurre', 'dairy', 'g'),
(UUID(), 'Crème fraîche', 'dairy', 'ml'),
(UUID(), 'Fromage râpé', 'dairy', 'g'),
(UUID(), 'Parmesan', 'dairy', 'g'),
(UUID(), 'Mozzarella', 'dairy', 'g'),
(UUID(), 'Yaourt', 'dairy', 'pièce'),
(UUID(), 'Oeuf', 'dairy', 'pièce'),

-- Féculents
(UUID(), 'Riz', 'grain', 'g'),
(UUID(), 'Pâtes', 'grain', 'g'),
(UUID(), 'Pain', 'grain', 'pièce'),
(UUID(), 'Farine', 'grain', 'g'),
(UUID(), 'Semoule', 'grain', 'g'),
(UUID(), 'Quinoa', 'grain', 'g'),

-- Épices et aromates
(UUID(), 'Sel', 'spice', 'pincée'),
(UUID(), 'Poivre', 'spice', 'pincée'),
(UUID(), 'Paprika', 'spice', 'cuillère à café'),
(UUID(), 'Cumin', 'spice', 'cuillère à café'),
(UUID(), 'Curry', 'spice', 'cuillère à café'),
(UUID(), 'Thym', 'spice', 'branche'),
(UUID(), 'Basilic', 'spice', 'feuille'),
(UUID(), 'Persil', 'spice', 'bouquet'),
(UUID(), 'Coriandre', 'spice', 'bouquet'),
(UUID(), 'Romarin', 'spice', 'branche'),

-- Condiments
(UUID(), 'Huile d''olive', 'condiment', 'cuillère à soupe'),
(UUID(), 'Vinaigre balsamique', 'condiment', 'cuillère à soupe'),
(UUID(), 'Sauce soja', 'condiment', 'cuillère à soupe'),
(UUID(), 'Moutarde', 'condiment', 'cuillère à café'),
(UUID(), 'Mayonnaise', 'condiment', 'cuillère à soupe'),
(UUID(), 'Ketchup', 'condiment', 'cuillère à soupe'),
(UUID(), 'Miel', 'condiment', 'cuillère à soupe'),
(UUID(), 'Sucre', 'condiment', 'g'),
(UUID(), 'Concentré de tomate', 'condiment', 'cuillère à soupe');

-- ============================================
-- FIN DU SCRIPT
-- ============================================

-- Pour vérifier les tables, utilisez phpMyAdmin ou :
-- SHOW TABLES;
