-- Migration: Add leftover fields to meal_plan_items
-- Date: 2026-02-03
-- Description: Ajoute les colonnes is_leftover et source_item_id pour la gestion des restes

-- Ajouter la colonne is_leftover (indique si le repas est issu de restes)
ALTER TABLE meal_plan_items 
ADD COLUMN IF NOT EXISTS is_leftover BOOLEAN DEFAULT FALSE 
COMMENT 'Indique si ce repas provient de restes';

-- Ajouter la colonne source_item_id (référence au repas original)
ALTER TABLE meal_plan_items 
ADD COLUMN IF NOT EXISTS source_item_id CHAR(36) NULL 
COMMENT 'Référence au repas original (si restes)';

-- Index pour optimiser les requêtes sur les restes
CREATE INDEX IF NOT EXISTS idx_meal_plan_items_leftover 
ON meal_plan_items (is_leftover) 
WHERE is_leftover = TRUE;

-- Afficher le résultat
SELECT 'Migration add_leftover_fields completed successfully' AS status;
