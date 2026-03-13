-- Migration: add_missing_recipe_columns
-- Ajoute les colonnes manquantes dans la table recipes
-- (video_url, source_name, copy_count, copied_from_id)
-- À exécuter sur les instances existantes (Synology et autres)

ALTER TABLE recipes
    ADD COLUMN IF NOT EXISTS video_url VARCHAR(255) NULL
        COMMENT 'Lien vers vidéo (TikTok/Insta/Youtube)'
        AFTER image_url,
    ADD COLUMN IF NOT EXISTS source_name VARCHAR(255) NULL
        COMMENT 'Nom de l auteur original, figé au moment de la copie'
        AFTER source_url,
    ADD COLUMN IF NOT EXISTS copy_count INT NOT NULL DEFAULT 0
        COMMENT 'Nombre de fois que cette recette a été copiée'
        AFTER is_public,
    ADD COLUMN IF NOT EXISTS copied_from_id CHAR(36) NULL
        COMMENT 'ID de la recette originale si copie'
        AFTER copy_count;
