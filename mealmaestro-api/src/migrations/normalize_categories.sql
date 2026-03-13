-- Migration : Normaliser les catégories d'ingrédients (français → ENUM anglais)
-- Date : 2026-02-15
-- Contexte : Les anciens bulkAdd auto-créaient des ingrédients avec des catégories FR de l'IA.
--            Cette migration unifie tout vers les valeurs ENUM anglaises.

UPDATE ingredients SET category = 'vegetable' WHERE category IN ('légume', 'légumes', 'legume', 'legumes');
UPDATE ingredients SET category = 'fruit'     WHERE category IN ('fruits');
UPDATE ingredients SET category = 'meat'      WHERE category IN ('viande', 'viandes');
UPDATE ingredients SET category = 'fish'      WHERE category IN ('poisson', 'poissons');
UPDATE ingredients SET category = 'dairy'     WHERE category IN ('produit_laitier', 'produits_laitiers', 'laitier', 'laitiers');
UPDATE ingredients SET category = 'grain'     WHERE category IN ('féculent', 'féculents', 'épicerie', 'epicerie', 'céréale', 'céréales');
UPDATE ingredients SET category = 'spice'     WHERE category IN ('épice', 'épices', 'epice', 'epices');
UPDATE ingredients SET category = 'condiment' WHERE category IN ('condiments', 'sauce', 'sauces', 'huile');
UPDATE ingredients SET category = 'beverage'  WHERE category IN ('boisson', 'boissons');
UPDATE ingredients SET category = 'other'     WHERE category NOT IN ('vegetable','fruit','meat','fish','dairy','grain','spice','condiment','beverage','other');
