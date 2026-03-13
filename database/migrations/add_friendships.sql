-- Migration: système amis + partage de recettes
-- Date: 2026-02-19

-- Nom de l'auteur original, figé au moment de la copie (même si la recette source est modifiée/supprimée)
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS source_name VARCHAR(255) NULL AFTER source_url;

CREATE TABLE IF NOT EXISTS friendships (
  id            CHAR(36) NOT NULL DEFAULT (UUID()),
  requester_id  CHAR(36) NOT NULL,
  receiver_id   CHAR(36) NOT NULL,
  status        ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  created_at    DATETIME NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id),
  UNIQUE KEY unique_friendship (requester_id, receiver_id),
  FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (receiver_id)  REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recipe_invitations (
  id           CHAR(36) NOT NULL DEFAULT (UUID()),
  recipe_id    CHAR(36) NOT NULL,
  sender_id    CHAR(36) NOT NULL,
  receiver_id  CHAR(36) NOT NULL,
  message      VARCHAR(500) NULL,
  status       ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  seen_at      DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id),
  FOREIGN KEY (recipe_id)   REFERENCES recipes(id)  ON DELETE CASCADE,
  FOREIGN KEY (sender_id)   REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (receiver_id) REFERENCES users(id)    ON DELETE CASCADE
);
