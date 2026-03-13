-- Migration: FAQ tables (categories + items)
-- Date: 2026-02-18

CREATE TABLE IF NOT EXISTS faq_categories (
    id CHAR(36) PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    icon VARCHAR(100) NOT NULL DEFAULT 'help-circle-outline',
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faq_items (
    id CHAR(36) PRIMARY KEY,
    category_id CHAR(36) NOT NULL,
    question VARCHAR(500) NOT NULL,
    answer TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES faq_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed: 5 categories
INSERT IGNORE INTO faq_categories (id, slug, title, icon, sort_order) VALUES
('faq-cat-001', 'getting-started', 'Premiers pas', 'rocket-outline', 1),
('faq-cat-002', 'meal-planning', 'Planification des repas', 'calendar-outline', 2),
('faq-cat-003', 'recipes', 'Recettes', 'restaurant-outline', 3),
('faq-cat-004', 'household', 'Foyer & partage', 'people-outline', 4),
('faq-cat-005', 'account', 'Compte & paramètres', 'settings-outline', 5);

-- Seed: FAQ items
INSERT IGNORE INTO faq_items (id, category_id, question, answer, sort_order) VALUES
-- Premiers pas
('faq-item-001', 'faq-cat-001', 'Comment créer mon compte ?', 'Connectez-vous simplement avec votre compte Google depuis l''écran de connexion. Votre profil sera automatiquement créé.', 1),
('faq-item-002', 'faq-cat-001', 'Comment configurer mon profil alimentaire ?', 'Rendez-vous dans Profil > Mon profil alimentaire pour définir vos préférences, allergies et régimes alimentaires.', 2),
('faq-item-003', 'faq-cat-001', 'Comment créer ou rejoindre un foyer ?', 'Depuis votre profil, accédez à la section "Mon foyer". Vous pouvez créer un nouveau foyer ou rejoindre un foyer existant avec un code d''invitation.', 3),

-- Planification des repas
('faq-item-004', 'faq-cat-002', 'Comment générer un planning de repas ?', 'Allez dans l''onglet Planning et appuyez sur le bouton de génération IA. L''assistant prendra en compte vos préférences et votre stock pour proposer des repas adaptés.', 1),
('faq-item-005', 'faq-cat-002', 'Puis-je modifier un repas planifié ?', 'Oui, appuyez sur un repas dans le planning pour le modifier, le remplacer par une autre recette ou le supprimer.', 2),
('faq-item-006', 'faq-cat-002', 'Le planning tient-il compte de mon stock ?', 'Oui, l''IA analyse votre stock actuel pour privilégier les ingrédients que vous avez déjà et éviter le gaspillage.', 3),

-- Recettes
('faq-item-007', 'faq-cat-003', 'Comment ajouter une recette ?', 'Appuyez sur le bouton "+" dans l''onglet Recettes. Vous pouvez saisir la recette manuellement ou la générer avec l''IA.', 1),
('faq-item-008', 'faq-cat-003', 'Comment partager une recette avec mon foyer ?', 'Ouvrez la recette et utilisez le bouton de partage pour la rendre accessible aux membres de votre foyer.', 2),
('faq-item-009', 'faq-cat-003', 'Comment sauvegarder une recette en favori ?', 'Appuyez sur l''icône coeur sur la fiche recette. Retrouvez tous vos favoris dans l''onglet dédié de l''écran Recettes.', 3),

-- Foyer & partage
('faq-item-010', 'faq-cat-004', 'Comment inviter quelqu''un dans mon foyer ?', 'Depuis votre profil, partagez le code d''invitation de votre foyer. L''autre personne pourra le saisir pour rejoindre le foyer.', 1),
('faq-item-011', 'faq-cat-004', 'Peut-on avoir plusieurs foyers ?', 'Oui, vous pouvez appartenir à plusieurs foyers et basculer entre eux depuis les paramètres de votre profil.', 2),
('faq-item-012', 'faq-cat-004', 'Comment gérer la liste de courses partagée ?', 'La liste de courses est automatiquement générée à partir du planning. Tous les membres du foyer peuvent cocher les articles achetés en temps réel.', 3),

-- Compte & paramètres
('faq-item-013', 'faq-cat-005', 'Quelle photo est utilisée pour mon avatar ?', 'Votre photo de profil est automatiquement synchronisée depuis votre compte Google. Pour la modifier, changez votre photo de profil directement dans votre compte Google.', 1),
('faq-item-014', 'faq-cat-005', 'Comment activer le mode sombre ?', 'Rendez-vous dans Profil > Préférences et activez le toggle "Mode sombre".', 2),
('faq-item-015', 'faq-cat-005', 'Comment supprimer mon compte ?', 'Contactez-nous via le formulaire de contact dans la section Aide & Support. Nous traiterons votre demande dans les meilleurs délais.', 3);
